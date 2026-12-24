//! mUSDG — ERC-20 **MOCK** de teste. Não é o USDG da Paxos e não tem valor.
//! Qualquer um pode emitir, até um teto por chamada.
#![cfg_attr(not(any(test, feature = "export-abi")), no_main)]
extern crate alloc;

use alloc::{string::String, vec, vec::Vec};
use alloy_primitives::{Address, U256};
use alloy_sol_types::sol;
use stylus_sdk::prelude::*;

sol! {
    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    error Insufficient();
    error MintTooLarge();
}

#[derive(SolidityError)]
pub enum TokenError {
    Insufficient(Insufficient),
    MintTooLarge(MintTooLarge),
}

sol_storage! {
    #[entrypoint]
    pub struct MockUsdg {
        uint256 total;
        mapping(address => uint256) balances;
        mapping(address => mapping(address => uint256)) allowances;
    }
}

#[public]
impl MockUsdg {
    pub fn name(&self) -> String {
        String::from("MOCK USDG (teste, sem valor)")
    }
    pub fn symbol(&self) -> String {
        String::from("mUSDG")
    }
    pub fn decimals(&self) -> u8 {
        6
    }
    pub fn total_supply(&self) -> U256 {
        self.total.get()
    }
    pub fn balance_of(&self, owner: Address) -> U256 {
        self.balances.get(owner)
    }
    pub fn allowance(&self, owner: Address, spender: Address) -> U256 {
        self.allowances.getter(owner).get(spender)
    }

    pub fn mint(&mut self, to: Address, amount: U256) -> Result<(), TokenError> {
        if amount > U256::from(1_000_000u64 * 1_000_000) {
            return Err(TokenError::MintTooLarge(MintTooLarge {}));
        }
        self.total.set(self.total.get() + amount);
        let b = self.balances.get(to);
        self.balances.setter(to).set(b + amount);
        self.vm().log(Transfer { from: Address::ZERO, to, value: amount });
        Ok(())
    }

    pub fn approve(&mut self, spender: Address, amount: U256) -> bool {
        let owner = self.vm().msg_sender();
        self.allowances.setter(owner).setter(spender).set(amount);
        self.vm().log(Approval { owner, spender, value: amount });
        true
    }

    pub fn transfer(&mut self, to: Address, amount: U256) -> Result<bool, TokenError> {
        let from = self.vm().msg_sender();
        self.move_funds(from, to, amount)
    }

    pub fn transfer_from(&mut self, from: Address, to: Address, amount: U256) -> Result<bool, TokenError> {
        let spender = self.vm().msg_sender();
        let allowed = self.allowances.getter(from).get(spender);
        if allowed < amount {
            return Err(TokenError::Insufficient(Insufficient {}));
        }
        self.allowances.setter(from).setter(spender).set(allowed - amount);
        self.move_funds(from, to, amount)
    }
}

impl MockUsdg {
    fn move_funds(&mut self, from: Address, to: Address, amount: U256) -> Result<bool, TokenError> {
        let b = self.balances.get(from);
        if b < amount {
            return Err(TokenError::Insufficient(Insufficient {}));
        }
        self.balances.setter(from).set(b - amount);
        let t = self.balances.get(to);
        self.balances.setter(to).set(t + amount);
        self.vm().log(Transfer { from, to, value: amount });
        Ok(true)
    }
}
