//! Regras puras de pontuação, taxa e cascata da Duplicata Viva.
//! O contrato Stylus compila exatamente este código. Valores em unidades do token.
#![cfg_attr(not(test), no_std)]

pub const BPS: u128 = 10_000;
/// Taxa da plataforma sobre a face.
pub const FEE_BPS: u128 = 35;
/// Parte do agente no desconto (face - adiantamento).
pub const AGENT_SHARE_BPS: u128 = 2_000;
/// Peso da garantia na pontuação (50%).
pub const COLLATERAL_WEIGHT_BPS: u128 = 5_000;
/// A garantia só pontua até 10% da face.
pub const COLLATERAL_SCORE_CAP_BPS: u128 = 1_000;
/// Garantia mínima: 3% da face.
pub const MIN_COLLATERAL_BPS: u128 = 300;
/// Teto de face, para nenhuma multiplicação estourar u128.
pub const MAX_FACE: u128 = u128::MAX / BPS;

fn part(value: u128, bps: u128) -> u128 {
    value * bps / BPS
}

pub fn fee(face: u128) -> u128 {
    part(face, FEE_BPS)
}

pub fn min_collateral(face: u128) -> u128 {
    part(face, MIN_COLLATERAL_BPS)
}

/// Pontuação antes das taxas (a taxa é igual para todos os lances).
pub fn score(face: u128, advance: u128, collateral: u128) -> u128 {
    let counted = collateral.min(part(face, COLLATERAL_SCORE_CAP_BPS));
    advance.saturating_add(part(counted, COLLATERAL_WEIGHT_BPS))
}

/// Quanto os investidores devem receber quando a face é coberta.
pub fn investor_entitlement(face: u128, advance: u128) -> u128 {
    face - part(face - advance, AGENT_SHARE_BPS)
}

#[derive(Debug, PartialEq, Eq, Clone, Copy)]
pub struct Waterfall {
    /// Parte da garantia cortada.
    pub cut: u128,
    /// Total para os investidores.
    pub investors: u128,
    /// Parte do desconto que vai ao agente.
    pub agent_fee: u128,
    /// Garantia devolvida ao agente.
    pub collateral_back: u128,
}

/// Cascata: a garantia cobre o que faltar da face; o total é pago primeiro
/// aos investidores (até o direito deles) e o resíduo vai ao agente.
/// Requer `advance <= face` e `paid <= face`.
pub fn waterfall(face: u128, advance: u128, paid: u128, collateral: u128) -> Waterfall {
    let cut = (face - paid).min(collateral);
    let total = paid + cut;
    let investors = total.min(investor_entitlement(face, advance));
    Waterfall {
        cut,
        investors,
        agent_fee: total - investors,
        collateral_back: collateral - cut,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const U: u128 = 1_000_000;
    // Exemplo do plano: R$ 100.000 a R$ 5,00 por USDG (câmbio simulado) = 20.000.
    // As contas abaixo usam a escala "1 unidade = R$ 1".
    const FACE: u128 = 100_000 * U;

    #[test]
    fn pontuacao_reproduz_o_exemplo() {
        let a = score(FACE, 93_800 * U, 5_000 * U);
        let b = score(FACE, 94_200 * U, 3_000 * U);
        assert_eq!((a, b), (96_300 * U, 95_700 * U));
        assert!(a > b);
        assert_eq!(fee(FACE), 350 * U);
        assert_eq!(93_800 * U - fee(FACE), 93_450 * U);
    }

    #[test]
    fn garantia_gigante_nao_compra_o_leilao() {
        assert_eq!(score(FACE, 50_000 * U, 100_000 * U), 55_000 * U);
    }

    #[test]
    fn pagamento_integral() {
        let w = waterfall(FACE, 93_800 * U, FACE, 5_000 * U);
        assert_eq!((w.cut, w.investors, w.agent_fee, w.collateral_back), (0, 98_760 * U, 1_240 * U, 5_000 * U));
    }

    #[test]
    fn pagou_96_mil_corta_garantia_primeiro() {
        let w = waterfall(FACE, 93_800 * U, 96_000 * U, 5_000 * U);
        assert_eq!((w.cut, w.investors, w.agent_fee, w.collateral_back), (4_000 * U, 98_760 * U, 1_240 * U, 1_000 * U));
    }

    #[test]
    fn calote_total_investidor_recebe_so_a_garantia() {
        let w = waterfall(FACE, 93_800 * U, 0, 5_000 * U);
        assert_eq!((w.cut, w.investors, w.agent_fee, w.collateral_back), (5_000 * U, 5_000 * U, 0, 0));
    }

    #[test]
    fn conserva_dinheiro_e_investidor_nunca_ganha_com_calote() {
        let adv = 93_800 * U;
        let full = waterfall(FACE, adv, FACE, 5_000 * U).investors;
        for k in 0..=100 {
            let paid = FACE / 100 * k;
            let w = waterfall(FACE, adv, paid, 5_000 * U);
            assert_eq!(w.investors + w.agent_fee + w.collateral_back, paid + 5_000 * U);
            assert!(w.investors <= full);
        }
    }
}
