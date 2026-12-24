// Conta Kernel 3.1 do agente e session key com menor privilégio (ZeroDev
// permissions, on-chain). Sem bundler nem conta externa: a UserOperation vai
// direto ao EntryPoint 0.7 numa transação da carteira que paga o gás.
import { createKernelAccount } from "@zerodev/sdk";
import { getEntryPoint, KERNEL_V3_1 } from "@zerodev/sdk/constants";
import { signerToEcdsaValidator } from "@zerodev/ecdsa-validator";
import { toPermissionValidator, serializePermissionAccount, deserializePermissionAccount } from "@zerodev/permissions";
import { toECDSASigner } from "@zerodev/permissions/signers";
import { toCallPolicy, toTimestampPolicy, CallPolicyVersion, ParamCondition } from "@zerodev/permissions/policies";
import { entryPoint07Abi, toPackedUserOperation } from "viem/account-abstraction";
import { engineAbi } from "../scripts/abi.mjs";

export const entryPoint = getEntryPoint("0.7");

/** Conta controlada só pelo dono (usada para aprovar token, definir teto e revogar). */
export async function ownerAccount(publicClient, owner) {
  const sudo = await signerToEcdsaValidator(publicClient, { signer: owner, entryPoint, kernelVersion: KERNEL_V3_1 });
  return createKernelAccount(publicClient, { entryPoint, kernelVersion: KERNEL_V3_1, plugins: { sudo } });
}

/**
 * O dono autoriza a chave do agente a fazer APENAS `bid` neste contrato, para
 * este sacado, até os tetos e até `validUntil`. Devolve a autorização serializada.
 */
export async function grantSession(publicClient, { owner, sessionKey, engine, sacado, maxAdvance, maxCollateral, validUntil }) {
  const sudo = await signerToEcdsaValidator(publicClient, { signer: owner, entryPoint, kernelVersion: KERNEL_V3_1 });
  const signer = await toECDSASigner({ signer: sessionKey });
  const regular = await toPermissionValidator(publicClient, {
    signer,
    entryPoint,
    kernelVersion: KERNEL_V3_1,
    policies: [
      toCallPolicy({
        policyVersion: CallPolicyVersion.V0_0_4,
        permissions: [
          {
            target: engine,
            valueLimit: 0n,
            abi: engineAbi,
            functionName: "bid",
            args: [
              null,
              { condition: ParamCondition.EQUAL, value: sacado },
              { condition: ParamCondition.LESS_THAN_OR_EQUAL, value: maxAdvance },
              { condition: ParamCondition.LESS_THAN_OR_EQUAL, value: maxCollateral },
            ],
          },
        ],
      }),
      toTimestampPolicy({ validUntil }),
    ],
  });
  const account = await createKernelAccount(publicClient, { entryPoint, kernelVersion: KERNEL_V3_1, plugins: { sudo, regular } });
  return serializePermissionAccount(account);
}

/** Lado do agente: só a autorização e a chave de sessão, nunca a chave do dono. */
export async function sessionAccount(publicClient, approval, sessionKey) {
  return deserializePermissionAccount(publicClient, entryPoint, KERNEL_V3_1, approval, await toECDSASigner({ signer: sessionKey }));
}

/**
 * Assina e envia uma UserOperation. Gás fixo e sem pré-simulação: uma operação
 * fora da política vira uma transação REAL revertida pelo EntryPoint.
 */
export async function sendUserOp(publicClient, relayer, account, calls) {
  const gasPrice = await publicClient.getGasPrice();
  const factory = await account.getFactoryArgs();
  const op = {
    sender: account.address,
    nonce: await account.getNonce(),
    ...(factory.factory ? factory : {}),
    callData: await account.encodeCalls(calls),
    callGasLimit: 1_000_000n,
    verificationGasLimit: 2_000_000n,
    preVerificationGas: 100_000n,
    maxFeePerGas: gasPrice * 2n,
    maxPriorityFeePerGas: 0n,
    signature: "0x",
  };
  op.signature = await account.signUserOperation(op);
  const handle = {
    address: entryPoint.address,
    abi: entryPoint07Abi,
    functionName: "handleOps",
    args: [[toPackedUserOperation(op)], relayer.account.address],
  };
  // Só para informar o motivo (FailedOp "AA2x ..."); a transação é enviada de qualquer forma.
  let reason = "";
  try {
    await publicClient.simulateContract({ ...handle, account: relayer.account });
  } catch (e) {
    reason = /AA\d\d[^\n"']*/.exec(`${e.message} ${e.metaMessages?.join(" ")}`)?.[0]?.trim() ?? e.shortMessage;
  }
  const hash = await relayer.writeContract({ ...handle, gas: 6_000_000n });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  // handleOps pode ter sucesso mesmo com a chamada interna revertendo.
  const failedInside = receipt.logs.some((l) => l.topics[0] === USEROP_EVENT && BigInt(`0x${l.data.slice(66, 130)}`) === 0n);
  // Fora da política, o EntryPoint reverte a transação inteira na validação.
  // Recusa do contrato-alvo, ao contrário, deixa a transação com sucesso.
  return { hash, ok: receipt.status === "success" && !failedInside, rejectedInValidation: receipt.status === "reverted", reason };
}
// UserOperationEvent(bytes32,address,address,uint256,bool,uint256,uint256)
const USEROP_EVENT = "0x49628fd1471006c1482da88028e9ce4dbb080b815c9b0344d39e5a8e6ec1419f";
