//! Ataques de docs/arquitetura-e-testes.md contra o motor.
//! O TestVM não desfaz escrita em revert: cada teste só reaproveita o estado
//! depois de erros que acontecem antes de qualquer escrita.
use super::{Error, *};
use stylus_sdk::testing::*;

const OPERATOR: Address = Address::repeat_byte(0x01);
const TOKEN: Address = Address::repeat_byte(0x02);
const TREASURY: Address = Address::repeat_byte(0x03);
const SUPPLIER: Address = Address::repeat_byte(0x04);
const SACADO: Address = Address::repeat_byte(0x05);
const AGENT_A: Address = Address::repeat_byte(0x0a);
const AGENT_B: Address = Address::repeat_byte(0x0b);
const INVESTOR: Address = Address::repeat_byte(0x11);
const INVESTOR_2: Address = Address::repeat_byte(0x12);
const SELF: Address = Address::repeat_byte(0xee);

const T0: u64 = 1_800_000_000;
const DAY: u64 = 86_400;
const AUCTION_SECS: u64 = 600;
const WINDOW: u64 = 600;
const DUE: u64 = T0 + 60 * DAY;
const GRACE: u64 = 300;

fn usd(v: u64) -> U256 {
    U256::from(v) * U256::from(1_000_000u64)
}

struct World {
    vm: TestVM,
    c: Engine,
}

impl World {
    fn new() -> Self {
        let vm = TestVM::default();
        vm.set_contract_address(SELF);
        vm.set_block_timestamp(T0);
        let mut c = Engine::from(&vm);
        c.constructor(OPERATOR, TOKEN, TREASURY, U256::from(GRACE), usd(50));
        let mut w = World { vm, c };
        w.as_(OPERATOR).set_sacado(SACADO, usd(1_000_000)).ok().unwrap();
        w.as_(AGENT_A).set_agent_limit(SACADO, usd(5_000));
        w.as_(AGENT_B).set_agent_limit(SACADO, usd(10_000));
        w
    }

    fn as_(&mut self, who: Address) -> &mut Engine {
        self.vm.set_sender(who);
        &mut self.c
    }

    fn at(&self, t: u64) {
        self.vm.set_block_timestamp(t);
    }

    fn expect_in(&self, from: Address, amount: U256) {
        let data = transferFromCall { from, to: SELF, amount }.abi_encode();
        self.vm.mock_call(TOKEN, data, U256::ZERO, Ok(ok_word()));
    }

    fn expect_out(&self, to: Address, amount: U256) {
        let data = transferCall { to, amount }.abi_encode();
        self.vm.mock_call(TOKEN, data, U256::ZERO, Ok(ok_word()));
    }

    fn register(&mut self, commitment: u8) -> Result<U256, Error> {
        self.as_(OPERATOR).register(
            B256::repeat_byte(commitment),
            SUPPLIER,
            SACADO,
            usd(100_000),
            U256::from(DUE),
            usd(90_000),
            U256::from(AUCTION_SECS),
            U256::from(WINDOW),
        )
    }

    fn confirmed(&mut self) -> U256 {
        let id = self.register(0x77).ok().unwrap();
        self.as_(SACADO).confirm(id).ok().unwrap();
        id
    }

    fn bid(&mut self, id: U256, agent: Address, advance: u64, col: u64) -> Result<(), Error> {
        self.expect_in(agent, usd(col));
        self.as_(agent).bid(id, SACADO, usd(advance), usd(col))
    }

    /// Exemplo do plano: B lança, A supera, fornecedor aceita.
    fn accepted(&mut self) -> U256 {
        let id = self.confirmed();
        self.bid(id, AGENT_B, 94_200, 3_000).ok().unwrap();
        self.bid(id, AGENT_A, 93_800, 5_000).ok().unwrap();
        self.at(T0 + AUCTION_SECS);
        self.as_(SUPPLIER).accept(id).ok().unwrap();
        id
    }

    fn fund(&mut self, id: U256, who: Address, amount: U256) -> Result<(), Error> {
        self.expect_in(who, amount);
        self.as_(who).fund(id, amount)
    }

    fn active(&mut self) -> U256 {
        let id = self.accepted();
        self.fund(id, INVESTOR, usd(70_000)).ok().unwrap();
        self.fund(id, INVESTOR_2, usd(23_800)).ok().unwrap();
        self.expect_out(SUPPLIER, usd(93_450));
        self.expect_out(TREASURY, usd(350));
        self.as_(OPERATOR).release(id).ok().unwrap();
        id
    }
}

fn ok_word() -> Vec<u8> {
    U256::from(1).to_be_bytes::<32>().to_vec()
}

#[test]
fn ataque_1_mesma_duplicata_duas_vezes() {
    let mut w = World::new();
    let id = w.register(0x77).ok().unwrap();
    assert!(matches!(w.register(0x77), Err(Error::Duplicate(Duplicate { existingId })) if existingId == id));
    // Continua recusada mesmo depois de contestada.
    w.as_(SACADO).contest(id).ok().unwrap();
    assert!(matches!(w.register(0x77), Err(Error::Duplicate(_))));
}

#[test]
fn so_operador_registra_e_so_sacado_cadastrado() {
    let mut w = World::new();
    let args = (U256::from(DUE), usd(90_000), U256::from(AUCTION_SECS), U256::from(WINDOW));
    let r = w.as_(SUPPLIER).register(B256::repeat_byte(1), SUPPLIER, SACADO, usd(100_000), args.0, args.1, args.2, args.3);
    assert!(matches!(r, Err(Error::NotAllowed(_))));
    let r = w.as_(OPERATOR).register(B256::repeat_byte(1), SUPPLIER, INVESTOR, usd(100_000), args.0, args.1, args.2, args.3);
    assert!(matches!(r, Err(Error::NotAllowed(_))));
}

#[test]
fn ataque_5_sem_confirmacao_do_sacado_o_leilao_nao_abre() {
    let mut w = World::new();
    let id = w.register(0x77).ok().unwrap();
    assert!(matches!(w.bid(id, AGENT_A, 93_800, 5_000), Err(Error::WrongState(_))));
    for intruder in [SUPPLIER, OPERATOR, AGENT_A] {
        assert!(matches!(w.as_(intruder).confirm(id), Err(Error::NotAllowed(_))));
    }
    assert_eq!(w.c.invoice(id).0, REGISTERED);
}

#[test]
fn ataque_7_pontuacao_a_vence_b() {
    let mut w = World::new();
    let id = w.confirmed();
    w.bid(id, AGENT_A, 93_800, 5_000).ok().unwrap();
    // B adianta mais, pontua menos: 95.700 contra 96.300.
    assert!(matches!(w.bid(id, AGENT_B, 94_200, 3_000), Err(Error::NotBetter(NotBetter { bestScore })) if bestScore == usd(96_300)));
    assert_eq!(w.c.position(id).0, AGENT_A);
}

#[test]
fn lance_superado_devolve_a_garantia() {
    let mut w = World::new();
    let id = w.accepted();
    assert_eq!(w.c.position(id).0, AGENT_A);
    assert_eq!(w.c.credit_of(AGENT_B), usd(3_000));
    assert_eq!(w.c.agent_info(AGENT_B, SACADO).1, U256::ZERO);
    w.expect_out(AGENT_B, usd(3_000));
    w.as_(AGENT_B).withdraw().ok().unwrap();
    assert!(matches!(w.as_(AGENT_B).withdraw(), Err(Error::Nothing(_))));
}

#[test]
fn ataque_6_sem_garantia_nao_ha_lance() {
    let mut w = World::new();
    let id = w.confirmed();
    assert!(matches!(w.bid(id, AGENT_A, 93_800, 2_999), Err(Error::LowCollateral(_))));
    // Teto do dono do agente para este sacado.
    assert!(matches!(w.bid(id, AGENT_A, 93_800, 5_001), Err(Error::AgentLimit(_))));
    // Transferência recusada pelo token: o lance reverte.
    let data = transferFromCall { from: AGENT_A, to: SELF, amount: usd(4_000) }.abi_encode();
    w.vm.mock_call(TOKEN, data, U256::ZERO, Ok(vec![0u8; 32])); // token devolve false
    let r = w.as_(AGENT_A).bid(id, SACADO, usd(93_800), usd(4_000));
    assert!(matches!(r, Err(Error::TokenFailed(_))));
}

#[test]
fn ataque_6_garantia_nao_sai_antes_do_vencimento() {
    let mut w = World::new();
    let id = w.active();
    assert!(matches!(w.as_(AGENT_A).withdraw(), Err(Error::Nothing(_))));
    assert!(matches!(w.as_(AGENT_A).refuse(id), Err(Error::WrongState(_))));
    assert!(matches!(w.as_(AGENT_A).settle(id), Err(Error::TooEarly(_))));
    w.at(DUE + GRACE - 1);
    assert!(matches!(w.as_(AGENT_A).settle(id), Err(Error::TooEarly(_))));
}

#[test]
fn ataque_4_escrow_so_libera_com_tudo_pronto() {
    let mut w = World::new();
    let id = w.register(0x77).ok().unwrap();
    assert!(matches!(w.as_(SUPPLIER).release(id), Err(Error::WrongState(_)))); // sem confirmação
    w.as_(SACADO).confirm(id).ok().unwrap();
    w.bid(id, AGENT_A, 93_800, 5_000).ok().unwrap();
    assert!(matches!(w.as_(SUPPLIER).release(id), Err(Error::WrongState(_)))); // leilão aberto
    assert!(matches!(w.as_(SUPPLIER).accept(id), Err(Error::TooEarly(_))));
    w.at(T0 + AUCTION_SECS);
    w.as_(SUPPLIER).accept(id).ok().unwrap();
    w.fund(id, INVESTOR, usd(93_799)).ok().unwrap();
    assert!(matches!(w.as_(SUPPLIER).release(id), Err(Error::NotFunded(NotFunded { missing })) if missing == usd(1)));
    assert!(matches!(w.fund(id, INVESTOR, usd(2)), Err(Error::BadAmount(_)))); // acima do que falta
}

#[test]
fn fracao_minima_de_50() {
    let mut w = World::new();
    let id = w.accepted();
    assert!(matches!(w.fund(id, INVESTOR, usd(49)), Err(Error::BadAmount(_))));
    w.fund(id, INVESTOR, usd(50)).ok().unwrap();
}

#[test]
fn ataque_3_pagou_menos_garantia_cortada_primeiro() {
    let mut w = World::new();
    let id = w.active();
    w.expect_in(SACADO, usd(96_000));
    w.as_(SACADO).pay(id, usd(96_000)).ok().unwrap();
    w.at(DUE + GRACE);
    w.as_(INVESTOR).settle(id).ok().unwrap();

    assert_eq!(w.c.position(id).5, usd(98_760)); // investidores recebem tudo
    assert_eq!(w.c.credit_of(AGENT_A), usd(1_240 + 1_000)); // taxa + sobra da garantia
    let info = w.c.agent_info(AGENT_A, SACADO);
    assert_eq!((info.1, info.2, info.3, info.4), (U256::ZERO, U256::from(1), U256::from(1), usd(4_000)));

    // Pro rata: 70.000 e 23.800 de 93.800 sobre 98.760.
    let a = usd(70_000) * usd(98_760) / usd(93_800);
    w.expect_out(INVESTOR, a);
    w.as_(INVESTOR).claim(id).ok().unwrap();
    assert!(matches!(w.as_(INVESTOR).claim(id), Err(Error::Nothing(_))));
    assert!(a + usd(23_800) * usd(98_760) / usd(93_800) <= usd(98_760));
}

#[test]
fn calote_alem_da_garantia_o_investidor_perde() {
    let mut w = World::new();
    let id = w.active();
    w.at(DUE + GRACE);
    w.as_(OPERATOR).settle(id).ok().unwrap();
    assert_eq!(w.c.position(id).5, usd(5_000));
    assert_eq!(w.c.credit_of(AGENT_A), U256::ZERO);
}

#[test]
fn pagamento_integral_liquida_antes_do_vencimento() {
    let mut w = World::new();
    let id = w.active();
    w.expect_in(SACADO, usd(100_000));
    w.as_(SACADO).pay(id, usd(100_000)).ok().unwrap();
    assert!(matches!(w.as_(SACADO).pay(id, usd(1)), Err(Error::BadAmount(_))));
    w.as_(SACADO).settle(id).ok().unwrap();
    assert_eq!(w.c.credit_of(AGENT_A), usd(6_240));
}

#[test]
fn financiamento_incompleto_reembolsa_tudo() {
    let mut w = World::new();
    let id = w.accepted();
    w.fund(id, INVESTOR, usd(1_000)).ok().unwrap();
    assert!(matches!(w.as_(INVESTOR).fail(id), Err(Error::TooEarly(_))));
    w.at(T0 + AUCTION_SECS + WINDOW);
    assert!(matches!(w.fund(id, INVESTOR, usd(100)), Err(Error::TooLate(_))));
    w.as_(INVESTOR).fail(id).ok().unwrap();
    assert_eq!(w.c.credit_of(AGENT_A), usd(5_000));
    assert_eq!(w.c.sacado_info(SACADO).1, U256::ZERO);
    w.expect_out(INVESTOR, usd(1_000));
    w.as_(INVESTOR).claim(id).ok().unwrap();
}

#[test]
fn fornecedor_sumido_nao_prende_a_garantia() {
    let mut w = World::new();
    let id = w.confirmed();
    w.bid(id, AGENT_A, 93_800, 5_000).ok().unwrap();
    w.at(T0 + AUCTION_SECS);
    assert!(matches!(w.as_(AGENT_A).refuse(id), Err(Error::NotAllowed(_))));
    w.at(T0 + AUCTION_SECS + WINDOW);
    assert!(matches!(w.as_(SUPPLIER).accept(id), Err(Error::TooLate(_))));
    w.as_(AGENT_A).refuse(id).ok().unwrap();
    assert_eq!(w.c.credit_of(AGENT_A), usd(5_000));
    w.as_(SUPPLIER).reopen(id).ok().unwrap();
}

#[test]
fn pausa_bloqueia_entrada_mas_nunca_saida() {
    let mut w = World::new();
    let id = w.accepted();
    w.fund(id, INVESTOR, usd(1_000)).ok().unwrap();
    assert!(matches!(w.as_(AGENT_A).set_paused(true), Err(Error::NotAllowed(_))));
    w.as_(OPERATOR).set_paused(true).ok().unwrap();
    assert!(matches!(w.fund(id, INVESTOR, usd(100)), Err(Error::Paused(_))));
    assert!(matches!(w.register(0x88), Err(Error::Paused(_))));
    w.at(T0 + AUCTION_SECS + WINDOW);
    w.as_(INVESTOR).fail(id).ok().unwrap();
    w.expect_out(INVESTOR, usd(1_000));
    w.as_(INVESTOR).claim(id).ok().unwrap();
    w.expect_out(AGENT_B, usd(3_000));
    w.as_(AGENT_B).withdraw().ok().unwrap();
}

#[test]
fn limite_de_exposicao_do_sacado() {
    let mut w = World::new();
    w.as_(OPERATOR).set_sacado(SACADO, usd(99_999)).ok().unwrap();
    let id = w.confirmed();
    w.bid(id, AGENT_A, 93_800, 5_000).ok().unwrap();
    w.at(T0 + AUCTION_SECS);
    assert!(matches!(w.as_(SUPPLIER).accept(id), Err(Error::SacadoLimit(_))));
}

// ---- resposta assinada do sacado ----
// O precompile ecrecover é simulado aqui; a criptografia real é testada no
// porte Solidity e no ciclo em rede.

const OTHER: Address = Address::repeat_byte(0x66);

impl World {
    /// "Assina": registra no precompile simulado que (digest, v, r, s) é de `signer`.
    fn sign(&mut self, id: U256, confirmed: bool, deadline: u64, signer: Address) {
        let digest = self.c.sacado_digest(id, confirmed, U256::from(deadline));
        let data = [digest.as_slice(), &U256::from(27u8).to_be_bytes::<32>(), &[1u8; 32], &[2u8; 32]].concat();
        self.vm.mock_static_call(Address::with_last_byte(1), data, Ok(signer.into_word().to_vec()));
    }

    fn respond(&mut self, id: U256, confirmed: bool, deadline: u64) -> Result<(), Error> {
        self.as_(OTHER).respond_by_sig(id, confirmed, U256::from(deadline), 27, B256::repeat_byte(1), B256::repeat_byte(2))
    }
}

#[test]
fn assinatura_do_sacado_abre_o_leilao_uma_vez_so() {
    let mut w = World::new();
    let id = w.register(1).ok().unwrap();
    w.sign(id, true, T0 + 900, SACADO);
    assert!(w.respond(id, true, T0 + 900).is_ok());
    assert!(matches!(w.respond(id, true, T0 + 900), Err(Error::WrongState(_)))); // replay
}

#[test]
fn assinatura_forjada_ou_de_outro_sacado_nao_abre() {
    let mut w = World::new();
    let id = w.register(1).ok().unwrap();
    assert!(matches!(w.respond(id, true, T0 + 900), Err(Error::BadSignature(_)))); // forjada
    w.sign(id, true, T0 + 900, OTHER);
    assert!(matches!(w.respond(id, true, T0 + 900), Err(Error::BadSignature(_))));
}

#[test]
fn assinatura_expirada_nao_abre() {
    let mut w = World::new();
    let id = w.register(1).ok().unwrap();
    w.sign(id, true, T0 + 900, SACADO);
    w.at(T0 + 901);
    assert!(matches!(w.respond(id, true, T0 + 900), Err(Error::TooLate(_))));
}

#[test]
fn valor_alterado_depois_da_assinatura_nao_abre() {
    let mut w = World::new();
    let id = w.register(1).ok().unwrap();
    let assinado = w.c.sacado_digest(id, true, U256::from(T0 + 900)); // sobre R$ 100.000
    w.sign(id, false, T0 + 900, SACADO);
    assert!(w.respond(id, false, T0 + 900).is_ok()); // contestou
    w.as_(OPERATOR).amend(id, usd(99_000), U256::from(DUE), usd(90_000)).ok().unwrap();
    assert_ne!(w.c.sacado_digest(id, true, U256::from(T0 + 900)), assinado);
    // Sobre o digest novo, a assinatura antiga recupera um endereço qualquer.
    w.sign(id, true, T0 + 900, OTHER);
    assert!(matches!(w.respond(id, true, T0 + 900), Err(Error::BadSignature(_))));
}
