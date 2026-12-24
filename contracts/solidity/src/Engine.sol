// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// Porte para Solidity do motor em contracts/engine (Rust/Stylus), que é a
/// referência. Existe porque a ativação Stylus está pausada nas testnets
/// (docs/decisoes/0002). Mesma ABI, mesmas regras; não evolui por conta própria.
interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

contract Engine {
    uint8 constant REGISTERED = 1;
    uint8 constant DISPUTED = 2;
    uint8 constant AUCTION = 3;
    uint8 constant FUNDING = 4;
    uint8 constant ACTIVE = 5;
    uint8 constant SETTLED = 6;
    uint8 constant FAILED = 7;

    // Mesmas constantes de contracts/core.
    uint256 constant BPS = 10_000;
    uint256 constant FEE_BPS = 35;
    uint256 constant AGENT_SHARE_BPS = 2_000;
    uint256 constant COLLATERAL_WEIGHT_BPS = 5_000;
    uint256 constant COLLATERAL_SCORE_CAP_BPS = 1_000;
    uint256 constant MIN_COLLATERAL_BPS = 300;
    uint256 constant MAX_FACE = type(uint128).max / BPS;

    event SacadoSet(address indexed sacado, uint256 limit);
    event Registered(uint256 indexed id, bytes32 commitment, address indexed sacado, address indexed supplier, uint256 face, uint256 due);
    event Amended(uint256 indexed id, uint256 face, uint256 due);
    event Contested(uint256 indexed id);
    event AuctionOpened(uint256 indexed id, uint256 endsAt);
    event BidPlaced(uint256 indexed id, address indexed agent, uint256 advance, uint256 collateral, uint256 score);
    event Accepted(uint256 indexed id, address indexed agent, uint256 fundingEndsAt);
    event BidReleased(uint256 indexed id, address indexed agent, uint256 collateral);
    event Funded(uint256 indexed id, address indexed investor, uint256 amount, uint256 total);
    event Released(uint256 indexed id, uint256 toSupplier, uint256 fee);
    event Paid(uint256 indexed id, uint256 amount, uint256 total);
    event Settled(uint256 indexed id, address indexed agent, uint256 paid, uint256 collateralCut, uint256 toInvestors, uint256 agentFee);
    event FundingFailed(uint256 indexed id);
    event Claimed(uint256 indexed id, address indexed investor, uint256 amount);
    event Withdrawn(address indexed account, uint256 amount);
    event PauseSet(bool paused);

    error NotAllowed();
    error WrongState(uint8 status);
    error Duplicate(uint256 existingId);
    error BadParams();
    error Paused();
    error TooLate();
    error TooEarly();
    error SacadoMismatch();
    error LowCollateral(uint256 minimum);
    error NotBetter(uint256 bestScore);
    error AgentLimit(uint256 available);
    error SacadoLimit();
    error BadAmount();
    error NotFunded(uint256 missing);
    error TokenFailed();
    error Nothing();
    error Reentrancy();
    error BadSignature();

    struct Invoice {
        uint8 status;
        address supplier;
        address sacado;
        bytes32 commitment;
        uint256 face;
        uint256 due;
        uint256 minAdvance;
        uint256 auctionSecs;
        uint256 windowSecs;
        uint256 auctionEnd;
        uint256 fundingEnd;
        address agent;
        uint256 advance;
        uint256 collateral;
        uint256 funded;
        uint256 paid;
        uint256 pot;
    }

    address immutable operator;
    address immutable token;
    address immutable treasury;
    uint256 immutable graceSecs;
    uint256 immutable minTicket;
    bool paused;
    uint256 count;
    uint256 private entered;
    // Sobe a cada resposta ou correção: assinatura antiga não vale de novo.
    mapping(uint256 => uint256) public sacadoNonce;

    bytes32 constant DOMAIN_TYPEHASH = keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 constant RESPONSE_TYPEHASH = keccak256(
        "Resposta(uint256 id,bytes32 commitment,address fornecedor,uint256 face,uint256 vencimento,uint256 minimo,bool confirma,uint256 nonce,uint256 validade)"
    );

    mapping(uint256 => Invoice) invoices;
    mapping(bytes32 => uint256) byCommitment;
    mapping(address => uint256) sacadoLimit;
    mapping(address => uint256) sacadoExposure;
    mapping(address => mapping(address => uint256)) agentLimit;
    mapping(address => mapping(address => uint256)) agentLocked;
    mapping(uint256 => mapping(address => uint256)) contributions;
    mapping(address => uint256) credit;
    mapping(address => uint256) agentSettled;
    mapping(address => uint256) agentCuts;
    mapping(address => uint256) agentCutTotal;

    constructor(address operator_, address token_, address treasury_, uint256 graceSecs_, uint256 minTicket_) {
        operator = operator_;
        token = token_;
        treasury = treasury_;
        graceSecs = graceSecs_;
        minTicket = minTicket_;
    }

    modifier nonReentrant() {
        if (entered != 0) revert Reentrancy();
        entered = 1;
        _;
        entered = 0;
    }

    // ---- operador ----

    function setPaused(bool p) external {
        _only(operator);
        paused = p;
        emit PauseSet(p);
    }

    function setSacado(address sacado, uint256 limit) external {
        _only(operator);
        sacadoLimit[sacado] = limit;
        emit SacadoSet(sacado, limit);
    }

    function register(
        bytes32 commitment,
        address supplier,
        address sacado,
        uint256 face,
        uint256 due,
        uint256 minAdvance,
        uint256 auctionSecs,
        uint256 windowSecs
    ) external returns (uint256 id) {
        _only(operator);
        _notPaused();
        if (byCommitment[commitment] != 0) revert Duplicate(byCommitment[commitment]);
        if (sacadoLimit[sacado] == 0 || supplier == address(0) || supplier == sacado) revert NotAllowed();
        _checkTerms(face, due, minAdvance, auctionSecs, windowSecs);
        id = ++count;
        byCommitment[commitment] = id;
        Invoice storage i = invoices[id];
        i.status = REGISTERED;
        i.supplier = supplier;
        i.sacado = sacado;
        i.commitment = commitment;
        i.face = face;
        i.due = due;
        i.minAdvance = minAdvance;
        i.auctionSecs = auctionSecs;
        i.windowSecs = windowSecs;
        emit Registered(id, commitment, sacado, supplier, face, due);
    }

    function amend(uint256 id, uint256 face, uint256 due, uint256 minAdvance) external {
        _only(operator);
        Invoice storage i = _expect(id, DISPUTED);
        _checkTerms(face, due, minAdvance, i.auctionSecs, i.windowSecs);
        i.face = face;
        i.due = due;
        i.minAdvance = minAdvance;
        i.status = REGISTERED;
        sacadoNonce[id] += 1;
        emit Amended(id, face, due);
    }

    // ---- sacado ----

    function contest(uint256 id) external {
        Invoice storage i = _expect(id, REGISTERED);
        _only(i.sacado);
        _contest(id, i);
    }

    function confirm(uint256 id) external {
        Invoice storage i = _expect(id, REGISTERED);
        _only(i.sacado);
        sacadoNonce[id] += 1;
        _openAuction(id, i);
    }

    /// Resposta assinada (EIP-712) pela carteira do sacado; qualquer um pode enviar.
    function respondBySig(uint256 id, bool confirmed, uint256 deadline, uint8 v, bytes32 r, bytes32 s) external {
        _notPaused();
        Invoice storage i = _expect(id, REGISTERED);
        if (block.timestamp > deadline) revert TooLate();
        address signer = ecrecover(sacadoDigest(id, confirmed, deadline), v, r, s);
        if (signer == address(0) || signer != i.sacado) revert BadSignature();
        if (confirmed) {
            sacadoNonce[id] += 1;
            _openAuction(id, i);
        } else {
            _contest(id, i);
        }
    }

    function sacadoDigest(uint256 id, bool confirmed, uint256 deadline) public view returns (bytes32) {
        Invoice storage i = invoices[id];
        bytes32 domain = keccak256(abi.encode(DOMAIN_TYPEHASH, keccak256("Duplicata Viva"), keccak256("1"), block.chainid, address(this)));
        // Em duas partes só para caber na pilha; o resultado é o mesmo abi.encode.
        bytes32 body = keccak256(
            bytes.concat(
                abi.encode(RESPONSE_TYPEHASH, id, i.commitment, i.supplier, i.face),
                abi.encode(i.due, i.minAdvance, confirmed, sacadoNonce[id], deadline)
            )
        );
        return keccak256(abi.encodePacked("\x19\x01", domain, body));
    }

    // ---- agente ----

    function setAgentLimit(address sacado, uint256 maxLocked) external {
        agentLimit[msg.sender][sacado] = maxLocked;
    }

    function bid(uint256 id, address sacado, uint256 advance, uint256 collateral) external nonReentrant {
        _notPaused();
        Invoice storage i = _expect(id, AUCTION);
        if (block.timestamp >= i.auctionEnd) revert TooLate();
        if (sacado != i.sacado) revert SacadoMismatch();
        if (advance >= i.face || advance < i.minAdvance) revert BadAmount();
        uint256 minCol = i.face * MIN_COLLATERAL_BPS / BPS;
        if (collateral > MAX_FACE) revert BadParams();
        if (collateral < minCol) revert LowCollateral(minCol);
        uint256 score = _score(i.face, advance, collateral);
        if (i.agent != address(0)) {
            uint256 best = _score(i.face, i.advance, i.collateral);
            if (score <= best) revert NotBetter(best);
            _releaseBid(id, i.agent, sacado, i.collateral);
        }
        uint256 locked = agentLocked[msg.sender][sacado];
        uint256 limit = agentLimit[msg.sender][sacado];
        uint256 available = limit > locked ? limit - locked : 0;
        if (collateral > available) revert AgentLimit(available);
        agentLocked[msg.sender][sacado] = locked + collateral;
        i.agent = msg.sender;
        i.advance = advance;
        i.collateral = collateral;
        emit BidPlaced(id, msg.sender, advance, collateral, score);
        _pull(msg.sender, collateral);
    }

    // ---- fornecedor ----

    function accept(uint256 id) external {
        Invoice storage i = _expect(id, AUCTION);
        _only(i.supplier);
        if (i.agent == address(0)) revert Nothing();
        if (block.timestamp < i.auctionEnd) revert TooEarly();
        if (block.timestamp >= i.auctionEnd + i.windowSecs || block.timestamp >= i.due) revert TooLate();
        uint256 exposure = sacadoExposure[i.sacado] + i.face;
        if (exposure > sacadoLimit[i.sacado]) revert SacadoLimit();
        sacadoExposure[i.sacado] = exposure;
        i.fundingEnd = block.timestamp + i.windowSecs;
        i.status = FUNDING;
        emit Accepted(id, i.agent, i.fundingEnd);
    }

    function refuse(uint256 id) external {
        Invoice storage i = _expect(id, AUCTION);
        if (i.agent == address(0)) revert Nothing();
        if (block.timestamp < i.auctionEnd) revert TooEarly();
        if (block.timestamp < i.auctionEnd + i.windowSecs) _only(i.supplier);
        _releaseBid(id, i.agent, i.sacado, i.collateral);
        i.agent = address(0);
        i.advance = 0;
        i.collateral = 0;
    }

    function reopen(uint256 id) external {
        Invoice storage i = _expect(id, AUCTION);
        _only(i.supplier);
        if (i.agent != address(0) || block.timestamp < i.auctionEnd) revert TooEarly();
        _openAuction(id, i);
    }

    // ---- investidor / escrow ----

    function fund(uint256 id, uint256 amount) external nonReentrant {
        _notPaused();
        Invoice storage i = _expect(id, FUNDING);
        if (block.timestamp >= i.fundingEnd) revert TooLate();
        uint256 remaining = i.advance - i.funded;
        if (amount == 0 || amount > remaining || amount < (minTicket < remaining ? minTicket : remaining)) revert BadAmount();
        contributions[id][msg.sender] += amount;
        i.funded += amount;
        emit Funded(id, msg.sender, amount, i.funded);
        _pull(msg.sender, amount);
    }

    function release(uint256 id) external nonReentrant {
        Invoice storage i = _expect(id, FUNDING);
        if (i.funded < i.advance) revert NotFunded(i.advance - i.funded);
        uint256 fee = i.face * FEE_BPS / BPS;
        uint256 net = i.advance - fee;
        i.status = ACTIVE;
        emit Released(id, net, fee);
        _push(i.supplier, net);
        _push(treasury, fee);
    }

    function fail(uint256 id) external {
        Invoice storage i = _expect(id, FUNDING);
        if (block.timestamp < i.fundingEnd || i.funded >= i.advance) revert TooEarly();
        i.status = FAILED;
        _dropExposure(i.sacado, i.face);
        _releaseBid(id, i.agent, i.sacado, i.collateral);
        emit FundingFailed(id);
    }

    function pay(uint256 id, uint256 amount) external nonReentrant {
        Invoice storage i = _expect(id, ACTIVE);
        if (amount == 0 || amount > i.face - i.paid) revert BadAmount();
        i.paid += amount;
        emit Paid(id, amount, i.paid);
        _pull(msg.sender, amount);
    }

    function settle(uint256 id) external {
        Invoice storage i = _expect(id, ACTIVE);
        if (i.paid < i.face && block.timestamp < i.due + graceSecs) revert TooEarly();
        // Cascata de contracts/core::waterfall.
        uint256 short = i.face - i.paid;
        uint256 cut = short < i.collateral ? short : i.collateral;
        uint256 total = i.paid + cut;
        uint256 entitlement = i.face - (i.face - i.advance) * AGENT_SHARE_BPS / BPS;
        uint256 investors = total < entitlement ? total : entitlement;
        uint256 agentFee = total - investors;
        address agent = i.agent;
        i.status = SETTLED;
        i.pot = investors;
        _dropExposure(i.sacado, i.face);
        _unlock(agent, i.sacado, i.collateral);
        credit[agent] += agentFee + i.collateral - cut;
        agentSettled[agent] += 1;
        if (cut > 0) {
            agentCuts[agent] += 1;
            agentCutTotal[agent] += cut;
        }
        emit Settled(id, agent, i.paid, cut, investors, agentFee);
    }

    function claim(uint256 id) external nonReentrant {
        Invoice storage i = invoices[id];
        uint256 mine = contributions[id][msg.sender];
        if (i.status != SETTLED && i.status != FAILED) revert WrongState(i.status);
        if (mine == 0) revert Nothing();
        uint256 amount = i.status == FAILED ? mine : mine * i.pot / i.advance;
        contributions[id][msg.sender] = 0;
        emit Claimed(id, msg.sender, amount);
        _push(msg.sender, amount);
    }

    function withdraw() external nonReentrant {
        uint256 amount = credit[msg.sender];
        if (amount == 0) revert Nothing();
        credit[msg.sender] = 0;
        emit Withdrawn(msg.sender, amount);
        _push(msg.sender, amount);
    }

    // ---- leitura ----

    function config() external view returns (address, address, address, uint256, uint256, bool, uint256) {
        return (operator, token, treasury, graceSecs, minTicket, paused, count);
    }

    function invoice(uint256 id)
        external
        view
        returns (uint8, address, address, bytes32, uint256, uint256, uint256, uint256, uint256)
    {
        Invoice storage i = invoices[id];
        return (i.status, i.supplier, i.sacado, i.commitment, i.face, i.due, i.minAdvance, i.auctionEnd, i.fundingEnd);
    }

    function position(uint256 id) external view returns (address, uint256, uint256, uint256, uint256, uint256) {
        Invoice storage i = invoices[id];
        return (i.agent, i.advance, i.collateral, i.funded, i.paid, i.pot);
    }

    function contribution(uint256 id, address investor) external view returns (uint256) {
        return contributions[id][investor];
    }

    function creditOf(address account) external view returns (uint256) {
        return credit[account];
    }

    function sacadoInfo(address sacado) external view returns (uint256, uint256) {
        return (sacadoLimit[sacado], sacadoExposure[sacado]);
    }

    function agentInfo(address agent, address sacado) external view returns (uint256, uint256, uint256, uint256, uint256) {
        return (agentLimit[agent][sacado], agentLocked[agent][sacado], agentSettled[agent], agentCuts[agent], agentCutTotal[agent]);
    }

    // ---- internas ----

    function _only(address who) private view {
        if (msg.sender != who) revert NotAllowed();
    }

    function _notPaused() private view {
        if (paused) revert Paused();
    }

    function _expect(uint256 id, uint8 wanted) private view returns (Invoice storage i) {
        i = invoices[id];
        if (i.status != wanted) revert WrongState(i.status);
    }

    function _checkTerms(uint256 face, uint256 due, uint256 minAdvance, uint256 auctionSecs, uint256 windowSecs) private view {
        if (face > MAX_FACE) revert BadParams();
        bool ok = auctionSecs != 0 && windowSecs != 0 && auctionSecs <= 30 days && windowSecs <= 30 days
            && minAdvance > face * FEE_BPS / BPS && minAdvance < face && due > block.timestamp + auctionSecs + windowSecs
            && due < block.timestamp + 366 days;
        if (!ok) revert BadParams();
    }

    function _contest(uint256 id, Invoice storage i) private {
        sacadoNonce[id] += 1;
        i.status = DISPUTED;
        emit Contested(id);
    }

    function _openAuction(uint256 id, Invoice storage i) private {
        uint256 end = block.timestamp + i.auctionSecs;
        if (end >= i.due) revert TooLate();
        i.auctionEnd = end;
        i.status = AUCTION;
        emit AuctionOpened(id, end);
    }

    function _score(uint256 face, uint256 advance, uint256 collateral) private pure returns (uint256) {
        uint256 cap = face * COLLATERAL_SCORE_CAP_BPS / BPS;
        return advance + (collateral < cap ? collateral : cap) * COLLATERAL_WEIGHT_BPS / BPS;
    }

    function _unlock(address agent, address sacado, uint256 amount) private {
        uint256 locked = agentLocked[agent][sacado];
        agentLocked[agent][sacado] = locked > amount ? locked - amount : 0;
    }

    function _releaseBid(uint256 id, address agent, address sacado, uint256 collateral) private {
        _unlock(agent, sacado, collateral);
        credit[agent] += collateral;
        emit BidReleased(id, agent, collateral);
    }

    function _dropExposure(address sacado, uint256 face) private {
        uint256 e = sacadoExposure[sacado];
        sacadoExposure[sacado] = e > face ? e - face : 0;
    }

    function _pull(address from, uint256 amount) private {
        _token(abi.encodeCall(IERC20.transferFrom, (from, address(this), amount)));
    }

    function _push(address to, uint256 amount) private {
        if (amount == 0) return;
        _token(abi.encodeCall(IERC20.transfer, (to, amount)));
    }

    function _token(bytes memory data) private {
        (bool ok, bytes memory ret) = token.call(data);
        if (!ok || ret.length != 32 || abi.decode(ret, (uint256)) != 1) revert TokenFailed();
    }
}
