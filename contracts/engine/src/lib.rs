//! Motor de leilão e risco da Duplicata Viva (Arbitrum Stylus).
//! Regras: docs/decisoes/0001-validacao-desenho.md. Contas: crate duplicata-core.
#![cfg_attr(not(any(test, feature = "export-abi")), no_main)]
extern crate alloc;

use alloc::{vec, vec::Vec};
use alloy_primitives::{Address, B256, U256};
use alloy_sol_types::{sol, SolCall};
use duplicata_core as core_;
use stylus_sdk::{call::{call, static_call}, crypto::keccak, prelude::*, stylus_core::calls::Call};

// Estados de uma duplicata.
pub const REGISTERED: u8 = 1;
pub const DISPUTED: u8 = 2;
pub const AUCTION: u8 = 3;
pub const FUNDING: u8 = 4;
pub const ACTIVE: u8 = 5;
pub const SETTLED: u8 = 6;
pub const FAILED: u8 = 7;

sol! {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);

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
    error BadSignature();
}

#[derive(SolidityError)]
pub enum Error {
    NotAllowed(NotAllowed),
    WrongState(WrongState),
    Duplicate(Duplicate),
    BadParams(BadParams),
    Paused(Paused),
    TooLate(TooLate),
    TooEarly(TooEarly),
    SacadoMismatch(SacadoMismatch),
    LowCollateral(LowCollateral),
    NotBetter(NotBetter),
    AgentLimit(AgentLimit),
    SacadoLimit(SacadoLimit),
    BadAmount(BadAmount),
    NotFunded(NotFunded),
    TokenFailed(TokenFailed),
    Nothing(Nothing),
    BadSignature(BadSignature),
}

sol_storage! {
    pub struct Invoice {
        uint8 status;
        address supplier;
        address sacado;
        bytes32 commitment;
        uint256 face;
        uint256 due;
        uint256 min_advance;
        uint256 auction_secs;
        uint256 window_secs;
        uint256 auction_end;
        uint256 funding_end;
        address agent;
        uint256 advance;
        uint256 collateral;
        uint256 funded;
        uint256 paid;
        uint256 pot;
    }

    #[entrypoint]
    pub struct Engine {
        address operator;
        address token;
        address treasury;
        uint256 grace_secs;
        uint256 min_ticket;
        bool paused;
        uint256 count;
        mapping(uint256 => Invoice) invoices;
        mapping(bytes32 => uint256) by_commitment;
        mapping(address => uint256) sacado_limit;
        mapping(address => uint256) sacado_exposure;
        mapping(address => mapping(address => uint256)) agent_limit;
        mapping(address => mapping(address => uint256)) agent_locked;
        mapping(uint256 => mapping(address => uint256)) contributions;
        mapping(address => uint256) credit;
        mapping(address => uint256) agent_settled;
        mapping(address => uint256) agent_cuts;
        mapping(address => uint256) agent_cut_total;
        // Sobe a cada resposta ou correção: assinatura antiga não vale de novo.
        mapping(uint256 => uint256) sacado_nonce;
    }
}

/// face precisa caber nas contas do núcleo.
fn small(v: U256) -> Result<u128, Error> {
    match u128::try_from(v) {
        Ok(x) if x <= core_::MAX_FACE => Ok(x),
        _ => Err(Error::BadParams(BadParams {})),
    }
}

fn u(v: u128) -> U256 {
    U256::from(v)
}

#[public]
impl Engine {
    #[constructor]
    pub fn constructor(&mut self, operator: Address, token: Address, treasury: Address, grace_secs: U256, min_ticket: U256) {
        self.operator.set(operator);
        self.token.set(token);
        self.treasury.set(treasury);
        self.grace_secs.set(grace_secs);
        self.min_ticket.set(min_ticket);
    }

    // ---- operador ----

    pub fn set_paused(&mut self, paused: bool) -> Result<(), Error> {
        self.only_operator()?;
        self.paused.set(paused);
        self.vm().log(PauseSet { paused });
        Ok(())
    }

    pub fn set_sacado(&mut self, sacado: Address, limit: U256) -> Result<(), Error> {
        self.only_operator()?;
        self.sacado_limit.setter(sacado).set(limit);
        self.vm().log(SacadoSet { sacado, limit });
        Ok(())
    }

    /// `commitment` = HMAC dos campos de identidade, calculado fora da cadeia.
    /// Um compromisso só pode ser registrado uma vez, para sempre.
    #[allow(clippy::too_many_arguments)]
    pub fn register(
        &mut self,
        commitment: B256,
        supplier: Address,
        sacado: Address,
        face: U256,
        due: U256,
        min_advance: U256,
        auction_secs: U256,
        window_secs: U256,
    ) -> Result<U256, Error> {
        self.only_operator()?;
        self.not_paused()?;
        let existing = self.by_commitment.get(commitment);
        if !existing.is_zero() {
            return Err(Error::Duplicate(Duplicate { existingId: existing }));
        }
        if self.sacado_limit.get(sacado).is_zero() || supplier == Address::ZERO || supplier == sacado {
            return Err(Error::NotAllowed(NotAllowed {}));
        }
        self.check_terms(face, due, min_advance, auction_secs, window_secs)?;

        let id = self.count.get() + U256::from(1);
        self.count.set(id);
        self.by_commitment.setter(commitment).set(id);
        let mut inv = self.invoices.setter(id);
        inv.status.set(alloy_primitives::Uint::from(REGISTERED));
        inv.supplier.set(supplier);
        inv.sacado.set(sacado);
        inv.commitment.set(commitment);
        inv.face.set(face);
        inv.due.set(due);
        inv.min_advance.set(min_advance);
        inv.auction_secs.set(auction_secs);
        inv.window_secs.set(window_secs);
        self.vm().log(Registered { id, commitment, sacado, supplier, face, due });
        Ok(id)
    }

    /// Correção pedida pelo sacado. A identidade (compromisso) não muda.
    pub fn amend(&mut self, id: U256, face: U256, due: U256, min_advance: U256) -> Result<(), Error> {
        self.only_operator()?;
        self.expect(id, DISPUTED)?;
        let (a, w) = {
            let inv = self.invoices.get(id);
            (inv.auction_secs.get(), inv.window_secs.get())
        };
        self.check_terms(face, due, min_advance, a, w)?;
        let mut inv = self.invoices.setter(id);
        inv.face.set(face);
        inv.due.set(due);
        inv.min_advance.set(min_advance);
        self.bump_nonce(id);
        self.set_status(id, REGISTERED);
        self.vm().log(Amended { id, face, due });
        Ok(())
    }

    // ---- sacado ----

    pub fn contest(&mut self, id: U256) -> Result<(), Error> {
        self.expect(id, REGISTERED)?;
        self.only(self.invoices.get(id).sacado.get())?;
        self.apply_contest(id);
        Ok(())
    }

    /// Sem a resposta do próprio sacado, o leilão nunca abre.
    pub fn confirm(&mut self, id: U256) -> Result<(), Error> {
        self.expect(id, REGISTERED)?;
        self.only(self.invoices.get(id).sacado.get())?;
        self.bump_nonce(id);
        self.open_auction(id)
    }

    /// Resposta assinada (EIP-712) pela carteira do sacado; qualquer um pode enviar.
    pub fn respond_by_sig(&mut self, id: U256, confirmed: bool, deadline: U256, v: u8, r: B256, s: B256) -> Result<(), Error> {
        self.not_paused()?;
        self.expect(id, REGISTERED)?;
        if self.now() > deadline {
            return Err(Error::TooLate(TooLate {}));
        }
        let digest = self.sacado_digest(id, confirmed, deadline);
        let data = [digest.as_slice(), &U256::from(v).to_be_bytes::<32>(), r.as_slice(), s.as_slice()].concat();
        // Precompile ecrecover: resposta vazia quando a assinatura não recupera ninguém.
        let out = static_call(self.vm(), Call::new(), Address::with_last_byte(1), &data).unwrap_or_default();
        let sacado = self.invoices.get(id).sacado.get();
        if out.len() != 32 || Address::from_slice(&out[12..]) != sacado {
            return Err(Error::BadSignature(BadSignature {}));
        }
        if confirmed {
            self.bump_nonce(id);
            self.open_auction(id)
        } else {
            self.apply_contest(id);
            Ok(())
        }
    }

    pub fn sacado_nonce(&self, id: U256) -> U256 {
        self.sacado_nonce.get(id)
    }

    pub fn sacado_digest(&self, id: U256, confirmed: bool, deadline: U256) -> B256 {
        let i = self.invoices.get(id);
        let word = |v: U256| B256::from(v);
        let domain = keccak(
            [
                keccak(b"EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak(b"Duplicata Viva"),
                keccak(b"1"),
                word(U256::from(self.vm().chain_id())),
                self.vm().contract_address().into_word(),
            ]
            .concat(),
        );
        let body = keccak(
            [
                keccak(b"Resposta(uint256 id,bytes32 commitment,address fornecedor,uint256 face,uint256 vencimento,uint256 minimo,bool confirma,uint256 nonce,uint256 validade)"),
                word(id),
                i.commitment.get(),
                i.supplier.get().into_word(),
                word(i.face.get()),
                word(i.due.get()),
                word(i.min_advance.get()),
                word(U256::from(confirmed as u8)),
                word(self.sacado_nonce.get(id)),
                word(deadline),
            ]
            .concat(),
        );
        keccak([&[0x19u8, 0x01][..], domain.as_slice(), body.as_slice()].concat())
    }

    // ---- agente ----

    /// Teto acumulado de garantia que este agente aceita travar contra um sacado.
    pub fn set_agent_limit(&mut self, sacado: Address, max_locked: U256) {
        let agent = self.vm().msg_sender();
        self.agent_limit.setter(agent).setter(sacado).set(max_locked);
    }

    /// Lance em leilão inglês: precisa superar a melhor pontuação. A garantia é
    /// transferida nesta mesma transação; a do lance superado vira saldo.
    pub fn bid(&mut self, id: U256, sacado: Address, advance: U256, collateral: U256) -> Result<(), Error> {
        self.not_paused()?;
        self.expect(id, AUCTION)?;
        let now = self.now();
        let (inv_sacado, end, face, min_advance, prev, prev_adv, prev_col) = {
            let i = self.invoices.get(id);
            (i.sacado.get(), i.auction_end.get(), i.face.get(), i.min_advance.get(), i.agent.get(), i.advance.get(), i.collateral.get())
        };
        if now >= end {
            return Err(Error::TooLate(TooLate {}));
        }
        if sacado != inv_sacado {
            return Err(Error::SacadoMismatch(SacadoMismatch {}));
        }
        if advance >= face || advance < min_advance {
            return Err(Error::BadAmount(BadAmount {}));
        }
        let f = small(face)?;
        let min_col = core_::min_collateral(f);
        let col = small(collateral)?;
        if col < min_col {
            return Err(Error::LowCollateral(LowCollateral { minimum: u(min_col) }));
        }
        let score = core_::score(f, small(advance)?, col);
        if prev != Address::ZERO {
            let best = core_::score(f, small(prev_adv)?, small(prev_col)?);
            if score <= best {
                return Err(Error::NotBetter(NotBetter { bestScore: u(best) }));
            }
            self.release_bid(id, prev, sacado, prev_col);
        }

        let agent = self.vm().msg_sender();
        let locked = self.agent_locked.getter(agent).get(sacado);
        let limit = self.agent_limit.getter(agent).get(sacado);
        let available = limit.saturating_sub(locked);
        if collateral > available {
            return Err(Error::AgentLimit(AgentLimit { available }));
        }
        self.agent_locked.setter(agent).setter(sacado).set(locked + collateral);
        let mut inv = self.invoices.setter(id);
        inv.agent.set(agent);
        inv.advance.set(advance);
        inv.collateral.set(collateral);
        self.vm().log(BidPlaced { id, agent, advance, collateral, score: u(score) });
        self.pull(agent, collateral)
    }

    // ---- fornecedor ----

    /// Aceita o vencedor depois do leilão e abre o financiamento.
    pub fn accept(&mut self, id: U256) -> Result<(), Error> {
        self.expect(id, AUCTION)?;
        let (supplier, sacado, agent, end, window, face, due) = {
            let i = self.invoices.get(id);
            (i.supplier.get(), i.sacado.get(), i.agent.get(), i.auction_end.get(), i.window_secs.get(), i.face.get(), i.due.get())
        };
        self.only(supplier)?;
        let now = self.now();
        if agent == Address::ZERO {
            return Err(Error::Nothing(Nothing {}));
        }
        if now < end {
            return Err(Error::TooEarly(TooEarly {}));
        }
        if now >= end + window || now >= due {
            return Err(Error::TooLate(TooLate {}));
        }
        let exposure = self.sacado_exposure.get(sacado) + face;
        if exposure > self.sacado_limit.get(sacado) {
            return Err(Error::SacadoLimit(SacadoLimit {}));
        }
        self.sacado_exposure.setter(sacado).set(exposure);
        let funding_end = now + window;
        self.invoices.setter(id).funding_end.set(funding_end);
        self.set_status(id, FUNDING);
        self.vm().log(Accepted { id, agent, fundingEndsAt: funding_end });
        Ok(())
    }

    /// O fornecedor recusa o vencedor; passado o prazo de aceite, qualquer um
    /// pode chamar, para a garantia nunca ficar presa.
    pub fn refuse(&mut self, id: U256) -> Result<(), Error> {
        self.expect(id, AUCTION)?;
        let (supplier, sacado, agent, end, window, col) = {
            let i = self.invoices.get(id);
            (i.supplier.get(), i.sacado.get(), i.agent.get(), i.auction_end.get(), i.window_secs.get(), i.collateral.get())
        };
        if agent == Address::ZERO {
            return Err(Error::Nothing(Nothing {}));
        }
        let now = self.now();
        if now < end {
            return Err(Error::TooEarly(TooEarly {}));
        }
        if now < end + window {
            self.only(supplier)?;
        }
        self.release_bid(id, agent, sacado, col);
        let mut inv = self.invoices.setter(id);
        inv.agent.set(Address::ZERO);
        inv.advance.set(U256::ZERO);
        inv.collateral.set(U256::ZERO);
        Ok(())
    }

    /// Novo leilão para duplicata que ficou sem lance ou teve o lance recusado.
    pub fn reopen(&mut self, id: U256) -> Result<(), Error> {
        self.expect(id, AUCTION)?;
        let (supplier, agent, end) = {
            let i = self.invoices.get(id);
            (i.supplier.get(), i.agent.get(), i.auction_end.get())
        };
        self.only(supplier)?;
        if agent != Address::ZERO || self.now() < end {
            return Err(Error::TooEarly(TooEarly {}));
        }
        self.open_auction(id)
    }

    // ---- investidor / escrow ----

    pub fn fund(&mut self, id: U256, amount: U256) -> Result<(), Error> {
        self.not_paused()?;
        self.expect(id, FUNDING)?;
        let (end, advance, funded) = {
            let i = self.invoices.get(id);
            (i.funding_end.get(), i.advance.get(), i.funded.get())
        };
        if self.now() >= end {
            return Err(Error::TooLate(TooLate {}));
        }
        let remaining = advance - funded;
        if amount.is_zero() || amount > remaining || amount < self.min_ticket.get().min(remaining) {
            return Err(Error::BadAmount(BadAmount {}));
        }
        let investor = self.vm().msg_sender();
        let mine = self.contributions.getter(id).get(investor);
        self.contributions.setter(id).setter(investor).set(mine + amount);
        self.invoices.setter(id).funded.set(funded + amount);
        self.vm().log(Funded { id, investor, amount, total: funded + amount });
        self.pull(investor, amount)
    }

    /// Só libera com confirmação, leilão aceito e 100% financiado.
    pub fn release(&mut self, id: U256) -> Result<(), Error> {
        self.expect(id, FUNDING)?;
        let (supplier, face, advance, funded) = {
            let i = self.invoices.get(id);
            (i.supplier.get(), i.face.get(), i.advance.get(), i.funded.get())
        };
        if funded < advance {
            return Err(Error::NotFunded(NotFunded { missing: advance - funded }));
        }
        let fee = u(core_::fee(small(face)?));
        let net = advance - fee;
        self.set_status(id, ACTIVE);
        self.vm().log(Released { id, toSupplier: net, fee });
        self.push(supplier, net)?;
        let treasury = self.treasury.get();
        self.push(treasury, fee)
    }

    /// Financiamento incompleto no prazo: investidores reembolsam, agente recupera.
    pub fn fail(&mut self, id: U256) -> Result<(), Error> {
        self.expect(id, FUNDING)?;
        let (sacado, agent, end, face, advance, funded, col) = {
            let i = self.invoices.get(id);
            (i.sacado.get(), i.agent.get(), i.funding_end.get(), i.face.get(), i.advance.get(), i.funded.get(), i.collateral.get())
        };
        if self.now() < end || funded >= advance {
            return Err(Error::TooEarly(TooEarly {}));
        }
        self.set_status(id, FAILED);
        self.drop_exposure(sacado, face);
        self.release_bid(id, agent, sacado, col);
        self.vm().log(FundingFailed { id });
        Ok(())
    }

    /// Pagamento do sacado, total ou parcial, nunca acima da face.
    pub fn pay(&mut self, id: U256, amount: U256) -> Result<(), Error> {
        self.expect(id, ACTIVE)?;
        let (face, paid) = {
            let i = self.invoices.get(id);
            (i.face.get(), i.paid.get())
        };
        if amount.is_zero() || amount > face - paid {
            return Err(Error::BadAmount(BadAmount {}));
        }
        self.invoices.setter(id).paid.set(paid + amount);
        self.vm().log(Paid { id, amount, total: paid + amount });
        let payer = self.vm().msg_sender();
        self.pull(payer, amount)
    }

    /// Cascata: garantia cobre a falta, investidores primeiro, agente no resíduo.
    pub fn settle(&mut self, id: U256) -> Result<(), Error> {
        self.expect(id, ACTIVE)?;
        let (sacado, agent, due, face, advance, paid, col) = {
            let i = self.invoices.get(id);
            (i.sacado.get(), i.agent.get(), i.due.get(), i.face.get(), i.advance.get(), i.paid.get(), i.collateral.get())
        };
        if paid < face && self.now() < due + self.grace_secs.get() {
            return Err(Error::TooEarly(TooEarly {}));
        }
        let w = core_::waterfall(small(face)?, small(advance)?, small(paid)?, small(col)?);
        self.set_status(id, SETTLED);
        self.invoices.setter(id).pot.set(u(w.investors));
        self.drop_exposure(sacado, face);
        self.unlock(agent, sacado, col);
        self.add_credit(agent, u(w.agent_fee + w.collateral_back));
        let settled = self.agent_settled.get(agent);
        self.agent_settled.setter(agent).set(settled + U256::from(1));
        if w.cut > 0 {
            let n = self.agent_cuts.get(agent);
            self.agent_cuts.setter(agent).set(n + U256::from(1));
            let t = self.agent_cut_total.get(agent);
            self.agent_cut_total.setter(agent).set(t + u(w.cut));
        }
        self.vm().log(Settled { id, agent, paid, collateralCut: u(w.cut), toInvestors: u(w.investors), agentFee: u(w.agent_fee) });
        Ok(())
    }

    /// Investidor retira sua parte (liquidada) ou reembolso (financiamento falho).
    pub fn claim(&mut self, id: U256) -> Result<(), Error> {
        let investor = self.vm().msg_sender();
        let mine = self.contributions.getter(id).get(investor);
        let status = self.status(id);
        let (pot, advance) = {
            let i = self.invoices.get(id);
            (i.pot.get(), i.advance.get())
        };
        if status != SETTLED && status != FAILED {
            return Err(Error::WrongState(WrongState { status }));
        }
        if mine.is_zero() {
            return Err(Error::Nothing(Nothing {}));
        }
        let amount = if status == FAILED {
            mine
        } else {
            mine.checked_mul(pot).ok_or(Error::BadAmount(BadAmount {}))? / advance
        };
        self.contributions.setter(id).setter(investor).set(U256::ZERO);
        self.vm().log(Claimed { id, investor, amount });
        self.push(investor, amount)
    }

    /// Saque do saldo de agente (garantia devolvida e parte do desconto).
    pub fn withdraw(&mut self) -> Result<(), Error> {
        let account = self.vm().msg_sender();
        let amount = self.credit.get(account);
        if amount.is_zero() {
            return Err(Error::Nothing(Nothing {}));
        }
        self.credit.setter(account).set(U256::ZERO);
        self.vm().log(Withdrawn { account, amount });
        self.push(account, amount)
    }

    // ---- leitura ----

    pub fn config(&self) -> (Address, Address, Address, U256, U256, bool, U256) {
        (self.operator.get(), self.token.get(), self.treasury.get(), self.grace_secs.get(), self.min_ticket.get(), self.paused.get(), self.count.get())
    }

    /// (status, supplier, sacado, commitment, face, due, minAdvance, auctionEnd, fundingEnd)
    pub fn invoice(&self, id: U256) -> (u8, Address, Address, B256, U256, U256, U256, U256, U256) {
        let status = self.status(id);
        let i = self.invoices.get(id);
        (status, i.supplier.get(), i.sacado.get(), i.commitment.get(), i.face.get(), i.due.get(), i.min_advance.get(), i.auction_end.get(), i.funding_end.get())
    }

    /// (agent, advance, collateral, funded, paid, investorsPot)
    pub fn position(&self, id: U256) -> (Address, U256, U256, U256, U256, U256) {
        let i = self.invoices.get(id);
        (i.agent.get(), i.advance.get(), i.collateral.get(), i.funded.get(), i.paid.get(), i.pot.get())
    }

    pub fn contribution(&self, id: U256, investor: Address) -> U256 {
        self.contributions.getter(id).get(investor)
    }

    pub fn credit_of(&self, account: Address) -> U256 {
        self.credit.get(account)
    }

    pub fn sacado_info(&self, sacado: Address) -> (U256, U256) {
        (self.sacado_limit.get(sacado), self.sacado_exposure.get(sacado))
    }

    /// (teto, travado, liquidadas, com corte, total cortado)
    pub fn agent_info(&self, agent: Address, sacado: Address) -> (U256, U256, U256, U256, U256) {
        (
            self.agent_limit.getter(agent).get(sacado),
            self.agent_locked.getter(agent).get(sacado),
            self.agent_settled.get(agent),
            self.agent_cuts.get(agent),
            self.agent_cut_total.get(agent),
        )
    }
}

impl Engine {
    fn now(&self) -> U256 {
        U256::from(self.vm().block_timestamp())
    }

    fn status(&self, id: U256) -> u8 {
        self.invoices.get(id).status.get().to::<u8>()
    }

    fn set_status(&mut self, id: U256, status: u8) {
        self.invoices.setter(id).status.set(alloy_primitives::Uint::from(status));
    }

    fn expect(&self, id: U256, wanted: u8) -> Result<(), Error> {
        let status = self.status(id);
        if status != wanted {
            return Err(Error::WrongState(WrongState { status }));
        }
        Ok(())
    }

    fn only(&self, who: Address) -> Result<(), Error> {
        if self.vm().msg_sender() != who {
            return Err(Error::NotAllowed(NotAllowed {}));
        }
        Ok(())
    }

    fn only_operator(&self) -> Result<(), Error> {
        self.only(self.operator.get())
    }

    fn not_paused(&self) -> Result<(), Error> {
        if self.paused.get() {
            return Err(Error::Paused(Paused {}));
        }
        Ok(())
    }

    fn check_terms(&self, face: U256, due: U256, min_advance: U256, auction_secs: U256, window_secs: U256) -> Result<(), Error> {
        let f = small(face)?;
        let month = U256::from(30 * 86_400);
        let ok = !auction_secs.is_zero()
            && !window_secs.is_zero()
            && auction_secs <= month
            && window_secs <= month
            && min_advance > u(core_::fee(f))
            && min_advance < face
            && due > self.now() + auction_secs + window_secs
            && due < self.now() + U256::from(366 * 86_400);
        if ok {
            Ok(())
        } else {
            Err(Error::BadParams(BadParams {}))
        }
    }

    fn bump_nonce(&mut self, id: U256) {
        let n = self.sacado_nonce.get(id);
        self.sacado_nonce.setter(id).set(n + U256::from(1));
    }

    fn apply_contest(&mut self, id: U256) {
        self.bump_nonce(id);
        self.set_status(id, DISPUTED);
        self.vm().log(Contested { id });
    }

    fn open_auction(&mut self, id: U256) -> Result<(), Error> {
        let now = self.now();
        let (secs, due) = {
            let i = self.invoices.get(id);
            (i.auction_secs.get(), i.due.get())
        };
        let end = now + secs;
        if end >= due {
            return Err(Error::TooLate(TooLate {}));
        }
        self.invoices.setter(id).auction_end.set(end);
        self.set_status(id, AUCTION);
        self.vm().log(AuctionOpened { id, endsAt: end });
        Ok(())
    }

    fn unlock(&mut self, agent: Address, sacado: Address, amount: U256) {
        let locked = self.agent_locked.getter(agent).get(sacado);
        self.agent_locked.setter(agent).setter(sacado).set(locked.saturating_sub(amount));
    }

    fn add_credit(&mut self, account: Address, amount: U256) {
        let c = self.credit.get(account);
        self.credit.setter(account).set(c + amount);
    }

    /// Devolve a garantia inteira de um lance que não vai adiante.
    fn release_bid(&mut self, id: U256, agent: Address, sacado: Address, collateral: U256) {
        self.unlock(agent, sacado, collateral);
        self.add_credit(agent, collateral);
        self.vm().log(BidReleased { id, agent, collateral });
    }

    fn drop_exposure(&mut self, sacado: Address, face: U256) {
        let e = self.sacado_exposure.get(sacado);
        self.sacado_exposure.setter(sacado).set(e.saturating_sub(face));
    }

    fn pull(&mut self, from: Address, amount: U256) -> Result<(), Error> {
        let to = self.vm().contract_address();
        self.token_call(transferFromCall { from, to, amount }.abi_encode())
    }

    fn push(&mut self, to: Address, amount: U256) -> Result<(), Error> {
        if amount.is_zero() {
            return Ok(());
        }
        self.token_call(transferCall { to, amount }.abi_encode())
    }

    fn token_call(&mut self, data: Vec<u8>) -> Result<(), Error> {
        let token = self.token.get();
        let ctx = Call::new_mutating(self);
        match call(self.vm(), ctx, token, &data) {
            Ok(ret) if ret.len() == 32 && ret[31] == 1 => Ok(()),
            _ => Err(Error::TokenFailed(TokenFailed {})),
        }
    }
}

#[cfg(test)]
mod tests;
