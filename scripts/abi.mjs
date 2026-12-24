import { parseAbi } from "viem";

export const engineAbi = parseAbi([
  "function setSacado(address sacado, uint256 limit)",
  "function register(bytes32 commitment, address supplier, address sacado, uint256 face, uint256 due, uint256 minAdvance, uint256 auctionSecs, uint256 windowSecs) returns (uint256)",
  "function confirm(uint256 id)",
  "function setAgentLimit(address sacado, uint256 maxLocked)",
  "function bid(uint256 id, address sacado, uint256 advance, uint256 collateral)",
  "function accept(uint256 id)",
  "function fund(uint256 id, uint256 amount)",
  "function release(uint256 id)",
  "function pay(uint256 id, uint256 amount)",
  "function settle(uint256 id)",
  "function claim(uint256 id)",
  "function withdraw()",
  "function config() view returns (address, address, address, uint256, uint256, bool, uint256)",
  "function invoice(uint256 id) view returns (uint8, address, address, bytes32, uint256, uint256, uint256, uint256, uint256)",
  "function position(uint256 id) view returns (address, uint256, uint256, uint256, uint256, uint256)",
  "function agentInfo(address agent, address sacado) view returns (uint256, uint256, uint256, uint256, uint256)",
  "function creditOf(address account) view returns (uint256)",
  "error NotAllowed()",
  "error WrongState(uint8 status)",
  "error Duplicate(uint256 existingId)",
  "error BadParams()",
  "error TooEarly()",
  "error TooLate()",
  "error NotBetter(uint256 bestScore)",
  "error LowCollateral(uint256 minimum)",
  "error AgentLimit(uint256 available)",
  "error NotFunded(uint256 missing)",
  "error TokenFailed()",
]);

export const tokenAbi = parseAbi([
  "function mint(address to, uint256 amount)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function balanceOf(address owner) view returns (uint256)",
]);
