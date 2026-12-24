// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

// Os mesmos casos de contracts/engine/src/tests.rs, contra o porte.
import {Engine} from "../src/Engine.sol";
import {MockUSDG} from "../src/MockUSDG.sol";

interface Vm {
    function prank(address) external;
    function warp(uint256) external;
    function expectRevert(bytes calldata) external;
    function expectRevert(bytes4) external;
    function addr(uint256) external returns (address);
    function sign(uint256, bytes32) external returns (uint8, bytes32, bytes32);
}

contract EngineTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    address constant TREASURY = address(0x03);
    address constant SUPPLIER = address(0x04);
    address constant SACADO = address(0x05);
    address constant A = address(0x0a);
    address constant B = address(0x0b);
    address constant INV = address(0x11);
    address constant INV2 = address(0x12);
    uint256 constant U = 1e6;
    uint256 constant T0 = 1_800_000_000;
    uint256 constant SECS = 600;
    uint256 constant DUE = T0 + 60 days;
    uint256 constant GRACE = 300;

    Engine c;
    MockUSDG t;

    function setUp() public {
        vm.warp(T0);
        t = new MockUSDG();
        c = new Engine(address(this), address(t), TREASURY, GRACE, 50 * U);
        c.setSacado(SACADO, 1_000_000 * U);
        address[6] memory who = [A, B, INV, INV2, SACADO, SUPPLIER];
        for (uint256 k; k < who.length; k++) {
            t.mint(who[k], 200_000 * U);
            vm.prank(who[k]);
            t.approve(address(c), type(uint256).max);
        }
        vm.prank(A);
        c.setAgentLimit(SACADO, 5_000 * U);
        vm.prank(B);
        c.setAgentLimit(SACADO, 10_000 * U);
    }

    // ---- ajudantes ----

    function eq(uint256 a, uint256 b) internal pure {
        require(a == b, "diferente");
    }

    function status(uint256 id) internal view returns (uint8 s) {
        (s,,,,,,,,) = c.invoice(id);
    }

    function agentOf(uint256 id) internal view returns (address a) {
        (a,,,,,) = c.position(id);
    }

    function potOf(uint256 id) internal view returns (uint256 p) {
        (,,,,, p) = c.position(id);
    }

    function register(bytes32 h) internal returns (uint256) {
        return c.register(h, SUPPLIER, SACADO, 100_000 * U, DUE, 90_000 * U, SECS, SECS);
    }

    function confirmed() internal returns (uint256 id) {
        id = register("dup");
        vm.prank(SACADO);
        c.confirm(id);
    }

    function bid(uint256 id, address agent, uint256 adv, uint256 col) internal {
        vm.prank(agent);
        c.bid(id, SACADO, adv * U, col * U);
    }

    function accepted() internal returns (uint256 id) {
        id = confirmed();
        bid(id, B, 94_200, 3_000);
        bid(id, A, 93_800, 5_000);
        vm.warp(T0 + SECS);
        vm.prank(SUPPLIER);
        c.accept(id);
    }

    function fund(uint256 id, address who, uint256 amount) internal {
        vm.prank(who);
        c.fund(id, amount);
    }

    function active() internal returns (uint256 id) {
        id = accepted();
        fund(id, INV, 70_000 * U);
        fund(id, INV2, 23_800 * U);
        c.release(id);
    }

    function wrong(uint8 s) internal {
        vm.expectRevert(abi.encodeWithSelector(Engine.WrongState.selector, s));
    }

    // ---- ataques ----

    function test_ataque1_mesma_duplicata_duas_vezes() public {
        uint256 id = register("dup");
        vm.expectRevert(abi.encodeWithSelector(Engine.Duplicate.selector, id));
        register("dup");
        vm.prank(SACADO);
        c.contest(id);
        vm.expectRevert(abi.encodeWithSelector(Engine.Duplicate.selector, id));
        register("dup");
    }

    function test_so_operador_registra_e_so_sacado_cadastrado() public {
        vm.expectRevert(Engine.NotAllowed.selector);
        vm.prank(SUPPLIER);
        c.register("x", SUPPLIER, SACADO, 100_000 * U, DUE, 90_000 * U, SECS, SECS);
        vm.expectRevert(Engine.NotAllowed.selector);
        c.register("x", SUPPLIER, INV, 100_000 * U, DUE, 90_000 * U, SECS, SECS);
    }

    function test_ataque5_sem_confirmacao_o_leilao_nao_abre() public {
        uint256 id = register("dup");
        wrong(1);
        bid(id, A, 93_800, 5_000);
        address[3] memory intruders = [SUPPLIER, address(this), A];
        for (uint256 k; k < 3; k++) {
            vm.expectRevert(Engine.NotAllowed.selector);
            vm.prank(intruders[k]);
            c.confirm(id);
        }
        eq(status(id), 1);
    }

    function test_ataque7_pontuacao_a_vence_b() public {
        uint256 id = confirmed();
        bid(id, A, 93_800, 5_000);
        vm.expectRevert(abi.encodeWithSelector(Engine.NotBetter.selector, 96_300 * U));
        bid(id, B, 94_200, 3_000);
        require(agentOf(id) == A);
    }

    function test_lance_superado_devolve_a_garantia() public {
        uint256 id = accepted();
        require(agentOf(id) == A);
        eq(c.creditOf(B), 3_000 * U);
        vm.prank(B);
        c.withdraw();
        vm.expectRevert(Engine.Nothing.selector);
        vm.prank(B);
        c.withdraw();
    }

    function test_ataque6_sem_garantia_nao_ha_lance() public {
        uint256 id = confirmed();
        vm.expectRevert(abi.encodeWithSelector(Engine.LowCollateral.selector, 3_000 * U));
        bid(id, A, 93_800, 2_999);
        vm.expectRevert(abi.encodeWithSelector(Engine.AgentLimit.selector, 5_000 * U));
        bid(id, A, 93_800, 5_001);
        vm.prank(A);
        t.approve(address(c), 0);
        vm.expectRevert(Engine.TokenFailed.selector);
        bid(id, A, 93_800, 4_000);
    }

    function test_ataque6_garantia_nao_sai_antes_do_vencimento() public {
        uint256 id = active();
        vm.expectRevert(Engine.Nothing.selector);
        vm.prank(A);
        c.withdraw();
        wrong(5);
        vm.prank(A);
        c.refuse(id);
        vm.expectRevert(Engine.TooEarly.selector);
        c.settle(id);
        vm.warp(DUE + GRACE - 1);
        vm.expectRevert(Engine.TooEarly.selector);
        c.settle(id);
    }

    function test_ataque4_escrow_so_libera_com_tudo_pronto() public {
        uint256 id = register("dup");
        wrong(1);
        c.release(id);
        vm.prank(SACADO);
        c.confirm(id);
        bid(id, A, 93_800, 5_000);
        wrong(3);
        c.release(id);
        vm.expectRevert(Engine.TooEarly.selector);
        vm.prank(SUPPLIER);
        c.accept(id);
        vm.warp(T0 + SECS);
        vm.prank(SUPPLIER);
        c.accept(id);
        fund(id, INV, 93_799 * U);
        vm.expectRevert(abi.encodeWithSelector(Engine.NotFunded.selector, U));
        c.release(id);
        vm.expectRevert(Engine.BadAmount.selector);
        fund(id, INV, 2 * U);
    }

    function test_fracao_minima_de_50() public {
        uint256 id = accepted();
        vm.expectRevert(Engine.BadAmount.selector);
        fund(id, INV, 49 * U);
        fund(id, INV, 50 * U);
    }

    function test_ataque3_pagou_menos_garantia_cortada_primeiro() public {
        uint256 id = active();
        eq(t.balanceOf(SUPPLIER), 200_000 * U + 93_450 * U);
        eq(t.balanceOf(TREASURY), 350 * U);
        vm.prank(SACADO);
        c.pay(id, 96_000 * U);
        vm.warp(DUE + GRACE);
        c.settle(id);
        eq(potOf(id), 98_760 * U);
        eq(c.creditOf(A), 2_240 * U);
        (, uint256 locked, uint256 settled, uint256 cuts, uint256 total) = c.agentInfo(A, SACADO);
        eq(locked, 0);
        eq(settled, 1);
        eq(cuts, 1);
        eq(total, 4_000 * U);
        uint256 before = t.balanceOf(INV);
        vm.prank(INV);
        c.claim(id);
        eq(t.balanceOf(INV) - before, 70_000 * U * (98_760 * U) / (93_800 * U));
        vm.expectRevert(Engine.Nothing.selector);
        vm.prank(INV);
        c.claim(id);
        vm.prank(INV2);
        c.claim(id);
    }

    function test_calote_alem_da_garantia_o_investidor_perde() public {
        uint256 id = active();
        vm.warp(DUE + GRACE);
        c.settle(id);
        eq(potOf(id), 5_000 * U);
        eq(c.creditOf(A), 0);
    }

    function test_pagamento_integral_liquida_antes_do_vencimento() public {
        uint256 id = active();
        vm.prank(SACADO);
        c.pay(id, 100_000 * U);
        vm.expectRevert(Engine.BadAmount.selector);
        vm.prank(SACADO);
        c.pay(id, U);
        c.settle(id);
        eq(c.creditOf(A), 6_240 * U);
    }

    function test_financiamento_incompleto_reembolsa_tudo() public {
        uint256 id = accepted();
        fund(id, INV, 1_000 * U);
        vm.expectRevert(Engine.TooEarly.selector);
        c.fail(id);
        vm.warp(T0 + SECS + SECS);
        vm.expectRevert(Engine.TooLate.selector);
        fund(id, INV, 100 * U);
        c.fail(id);
        eq(c.creditOf(A), 5_000 * U);
        (, uint256 exposure) = c.sacadoInfo(SACADO);
        eq(exposure, 0);
        vm.prank(INV);
        c.claim(id);
        eq(t.balanceOf(INV), 200_000 * U);
    }

    function test_fornecedor_sumido_nao_prende_a_garantia() public {
        uint256 id = confirmed();
        bid(id, A, 93_800, 5_000);
        vm.warp(T0 + SECS);
        vm.expectRevert(Engine.NotAllowed.selector);
        vm.prank(A);
        c.refuse(id);
        vm.warp(T0 + SECS + SECS);
        vm.expectRevert(Engine.TooLate.selector);
        vm.prank(SUPPLIER);
        c.accept(id);
        vm.prank(A);
        c.refuse(id);
        eq(c.creditOf(A), 5_000 * U);
        vm.prank(SUPPLIER);
        c.reopen(id);
    }

    function test_pausa_bloqueia_entrada_mas_nunca_saida() public {
        uint256 id = accepted();
        fund(id, INV, 1_000 * U);
        vm.expectRevert(Engine.NotAllowed.selector);
        vm.prank(A);
        c.setPaused(true);
        c.setPaused(true);
        vm.expectRevert(Engine.Paused.selector);
        fund(id, INV, 100 * U);
        vm.expectRevert(Engine.Paused.selector);
        register("outra");
        vm.warp(T0 + SECS + SECS);
        c.fail(id);
        vm.prank(INV);
        c.claim(id);
        vm.prank(B);
        c.withdraw();
    }

    function test_limite_de_exposicao_do_sacado() public {
        c.setSacado(SACADO, 99_999 * U);
        uint256 id = confirmed();
        bid(id, A, 93_800, 5_000);
        vm.warp(T0 + SECS);
        vm.expectRevert(Engine.SacadoLimit.selector);
        vm.prank(SUPPLIER);
        c.accept(id);
    }
}

/// Ataques à resposta assinada, com ecrecover de verdade.
contract SacadoSigTest is EngineTest {
    uint256 constant PK = 0xA11CE;
    address signer;
    uint256 id;

    function prepare() internal {
        signer = vm.addr(PK);
        c.setSacado(signer, 1_000_000 * U);
        id = c.register("assinada", SUPPLIER, signer, 100_000 * U, DUE, 90_000 * U, SECS, SECS);
    }

    function sig(uint256 pk, uint256 which, bool yes, uint256 deadline) internal returns (uint8 v, bytes32 r, bytes32 s) {
        (v, r, s) = vm.sign(pk, c.sacadoDigest(which, yes, deadline));
    }

    function test_sacado_assina_e_o_leilao_abre_uma_vez() public {
        prepare();
        (uint8 v, bytes32 r, bytes32 s) = sig(PK, id, true, T0 + 900);
        c.respondBySig(id, true, T0 + 900, v, r, s); // quem envia não é o sacado
        eq(status(id), 3);
        vm.expectRevert(abi.encodeWithSelector(Engine.WrongState.selector, uint8(3)));
        c.respondBySig(id, true, T0 + 900, v, r, s); // replay
    }

    function test_assinatura_forjada_ou_de_outro_sacado() public {
        prepare();
        (uint8 v, bytes32 r, bytes32 s) = sig(0xBAD, id, true, T0 + 900);
        vm.expectRevert(Engine.BadSignature.selector);
        c.respondBySig(id, true, T0 + 900, v, r, s);
        vm.expectRevert(Engine.BadSignature.selector);
        c.respondBySig(id, true, T0 + 900, 27, bytes32(uint256(1)), bytes32(uint256(2)));
    }

    function test_assinatura_expirada_ou_com_prazo_trocado() public {
        prepare();
        (uint8 v, bytes32 r, bytes32 s) = sig(PK, id, true, T0 + 900);
        vm.expectRevert(Engine.BadSignature.selector);
        c.respondBySig(id, true, T0 + 9_000, v, r, s); // esticar a validade
        vm.warp(T0 + 901);
        vm.expectRevert(Engine.TooLate.selector);
        c.respondBySig(id, true, T0 + 900, v, r, s);
    }

    function test_resposta_invertida_nao_vale() public {
        prepare();
        (uint8 v, bytes32 r, bytes32 s) = sig(PK, id, false, T0 + 900);
        vm.expectRevert(Engine.BadSignature.selector);
        c.respondBySig(id, true, T0 + 900, v, r, s);
    }

    function test_valor_trocado_depois_da_assinatura() public {
        prepare();
        (uint8 v, bytes32 r, bytes32 s) = sig(PK, id, true, T0 + 900);
        (uint8 v2, bytes32 r2, bytes32 s2) = sig(PK, id, false, T0 + 900);
        c.respondBySig(id, false, T0 + 900, v2, r2, s2);
        c.amend(id, 99_000 * U, DUE, 90_000 * U);
        vm.expectRevert(Engine.BadSignature.selector);
        c.respondBySig(id, true, T0 + 900, v, r, s);
    }

    function test_assinatura_de_outra_duplicata_nao_serve() public {
        prepare();
        uint256 other = c.register("outra", SUPPLIER, signer, 50_000 * U, DUE, 45_000 * U, SECS, SECS);
        (uint8 v, bytes32 r, bytes32 s) = sig(PK, id, true, T0 + 900);
        vm.expectRevert(Engine.BadSignature.selector);
        c.respondBySig(other, true, T0 + 900, v, r, s);
    }
}
