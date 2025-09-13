"use client";

import React from "react";
import {
  Button,
  Input,
  Checkbox,
  Label,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Tabs,
  TabsList,
  TabsTrigger,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  CopyButton,
} from "@/components/ui";

import ElectricBorder from "@/components/ElectricBorder";
import MagicLoader from "@/components/ui/magic-loader";
import { connectAndSiwe, resetSiweLocal } from "@/lib/siwe-client";
import { shortAddress } from "@/lib/format";
import { JazzAvatar } from "./JazzAvatar";
import { logEvent } from "@/lib/analytics";

export type SiweSession = { address: string; chainId: number } | null;

export type LoginDialogProps = {
  open: boolean;
  onOpenChange: (v: boolean) => void;

  // Key-based sign-in
  onLogin: (privateKeyHex: string, remember: boolean) => void;
  onGenerate: (remember: boolean) => void;

  // Wallet SIWE
  onSiweComplete?: (session: { address: string; chainId: number }) => void;
  siweSession?: SiweSession;
  walletAddress?: string | null;

  // Optional lifecycle hooks
  onStartCheck?: () => void;
  onEndCheck?: () => void;

  // Optional dedicated wallet connectors
  connectWithMetamask?: () => Promise<string>;
  connectWithWalletConnect?: () => Promise<string>;
};

type Phase = "idle" | "connecting" | "signing" | "verifying" | "success" | "error";

export default function LoginDialogV2(props: LoginDialogProps) {
  const {
    open,
    onOpenChange,
    onLogin,
    onGenerate,
    onSiweComplete,
    siweSession,
    walletAddress,
    onStartCheck,
    onEndCheck,
    connectWithMetamask,
    connectWithWalletConnect,
  } = props;

  const [tab, setTab] = React.useState<"wallet" | "key">("wallet");
  const [network, setNetwork] = React.useState<string>("11155111"); // Sepolia default
  const [key, setKey] = React.useState("");
  const [remember, setRemember] = React.useState(false);

  const [busy, setBusy] = React.useState(false);
  const [phase, setPhase] = React.useState<Phase>("idle");
  const [ok, setOk] = React.useState(false);
  const [siweErr, setSiweErr] = React.useState("");

  const looksHex = /^0x[0-9a-fA-F]{64}$/.test(key.trim()) || (/^[0-9a-fA-F]{64}$/.test(key.trim()) && !!key);

  function finishSuccess(session?: { address: string; chainId: number }) {
    try {
      if (session) onSiweComplete?.(session);
    } catch {}
    setSiweErr("");
    setOk(true);
    setPhase("success");
    const t = setTimeout(() => {
      onOpenChange(false);
      setOk(false);
    }, 700);
    return () => clearTimeout(t);
  }

  function resetTransient() {
    setSiweErr("");
    setOk(false);
    setBusy(false);
    setPhase("idle");
  }

  React.useEffect(() => {
    if (open) resetTransient();
  }, [open]);

  React.useEffect(() => {
    if (open && siweSession?.address) {
      setSiweErr("");
      setPhase("success");
      setOk(true);
      const t = setTimeout(() => {
        onOpenChange(false);
        setOk(false);
      }, 700);
      return () => clearTimeout(t);
    }
  }, [siweSession, open, onOpenChange]);

  React.useEffect(() => {
    if (!open) return;
    const eth: any = (globalThis as any).ethereum;
    if (!eth?.on) return;

    const onAccountsChanged = async (accs: string[]) => {
      if (accs && accs[0]) {
        try {
          const r = await fetch("/api/siwe/me", { cache: "no-store", credentials: "include" });
          const j = await r.json();
          if (j?.ok && j.session?.address) {
            finishSuccess(j.session);
            return;
          }
        } catch {}
        setSiweErr("");
        setPhase("signing");
      }
    };

    eth.on("accountsChanged", onAccountsChanged);
    return () => {
      try {
        eth.removeListener("accountsChanged", onAccountsChanged);
      } catch {}
    };
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    if (!(phase === "signing" || phase === "verifying")) return;

    let canceled = false;
    let attempts = 0;

    async function tick() {
      if (canceled) return;
      attempts += 1;
      try {
        const r = await fetch("/api/siwe/me", { cache: "no-store", credentials: "include" });
        const j = await r.json();
        if (j?.ok && j.session?.address) {
          finishSuccess(j.session);
          return;
        }
      } catch {}
      if (attempts < 12) setTimeout(tick, 250);
    }
    tick();
    return () => {
      canceled = true;
    };
  }, [open, phase]);

  async function doConnectAndSiwe() {
    setBusy(true);
    setSiweErr("");
    setPhase("connecting");
    onStartCheck?.();
    try {
      logEvent("siwe.sign.click", { chainId: parseInt(network) });

      const eth = (globalThis as any).ethereum;
      if (!eth) throw new Error("No EVM wallet detected");
      await eth.request({ method: "eth_requestAccounts" });

      setPhase("signing");
      const sess = await connectAndSiwe(location.host, location.origin, {
        targetChainId: parseInt(network),
        onPhase: (p: string) => {
          if (p === "verifying") setPhase("verifying");
        },
      });
      finishSuccess(sess);
    } catch (e: any) {
      setPhase("error");
      console.error("SIWE connect error:", e);
      try {
        const r = await fetch("/api/siwe/me", { cache: "no-store", credentials: "include" });
        const j = await r.json();
        if (j?.ok && j.session?.address) {
          finishSuccess(j.session);
          setSiweErr("");
          return;
        }
      } catch {}
      setSiweErr(e?.message ? `Failed to connect: ${e.message}` : "Failed to connect");
    } finally {
      setBusy(false);
      onEndCheck?.();
    }
  }

  async function disconnectSiwe() {
    logEvent("siwe.disconnect");
    resetSiweLocal();
    try {
      await fetch("/api/siwe/logout", { method: "POST", credentials: "include" });
    } catch {}
    onSiweComplete?.({ address: "", chainId: 0 } as any);
    onOpenChange(false);
  }

  function resetSiwe() {
    logEvent("siwe.reset");
    resetSiweLocal();
    try {
      fetch("/api/siwe/nonce", { cache: "no-store", credentials: "include" });
    } catch {}
    setSiweErr("");
    setPhase("idle");
  }

  const isBusy = busy || phase === "signing" || phase === "verifying";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="
          !p-0 overflow-hidden rounded-2xl border-0 bg-transparent
          data-[state=open]:animate-in data-[state=closed]:animate-out
        "
      >
        {/* Glass card with electric border */}
        <div className="relative">
          <ElectricBorder
            color="#a78bfa"
            speed={3}
            chaos={0.1}
            thickness={1}
            style={{ borderRadius: 18 }}
          >
            <div
              className="
                relative rounded-2xl
                border border-white/12
                bg-[rgba(10,14,22,0.55)]
                backdrop-blur-xl
                shadow-[0_10px_40px_rgba(0,0,0,0.45)]
              "
            >
              {/* top ribbon gradient for web3 vibe */}
              <div className="relative h-14 overflow-hidden rounded-t-2xl">
                <div className="absolute inset-0 bg-[radial-gradient(900px_280px_at_-10%_-40%,rgba(0,255,255,0.28),transparent),radial-gradient(700px_260px_at_110%_-20%,rgba(168,85,247,0.28),transparent)]" />
                <div className="absolute inset-0 bg-gradient-to-b from-white/10 to-transparent" />
                <DialogHeader className="relative z-10 px-5 py-3">
                  <DialogTitle className="text-base font-semibold text-white tracking-wide">
                    {siweSession ? "Connected" : "Sign in to BitMail"}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-white/80">
                    {siweSession ? "Wallet session is active." : "Connect a wallet or use a private key."}
                  </DialogDescription>
                </DialogHeader>
              </div>

              {/* content */}
              <div className="px-5 pt-4 pb-5 text-white">
                {/* tabs pill */}
                <div className="mb-4 flex justify-center">
                  <div className="inline-flex rounded-xl bg-white/5 p-1 border border-white/10">
                    <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
                      <TabsList className="bg-transparent p-0">
                        <TabsTrigger
                          value="wallet"
                          className="rounded-lg px-3 py-2 text-sm data-[state=active]:bg-white data-[state=active]:text-black"
                        >
                          Wallet
                        </TabsTrigger>
                        <TabsTrigger
                          value="key"
                          className="rounded-lg px-3 py-2 text-sm data-[state=active]:bg-white data-[state=active]:text-black"
                        >
                          Key
                        </TabsTrigger>
                      </TabsList>
                    </Tabs>
                  </div>
                </div>

                {tab === "wallet" ? (
                  <div className="grid gap-4">
                    <p className="text-sm text-white/85">
                      Use Sign-In with Ethereum (SIWE). Testnets are supported.
                    </p>

                    {/* network select */}
                    <div className="grid gap-1 md:grid-cols-[120px_1fr] md:items-center">
                      <Label className="text-xs text-white/70">Network</Label>
                      <Select value={network} onValueChange={setNetwork}>
                        <SelectTrigger className="w-full md:w-[220px] bg-white/5 border-white/15">
                          <SelectValue placeholder="Select network" />
                        </SelectTrigger>
                        <SelectContent className="bg-[#0b0f16] border-white/10">
                          <SelectItem value="11155111">Sepolia (ETH testnet)</SelectItem>
                          <SelectItem value="1">Ethereum Mainnet</SelectItem>
                          <SelectItem value="137">Polygon</SelectItem>
                          <SelectItem value="80002">Polygon Amoy (testnet)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* errors / status */}
                    {siweErr && <div className="text-xs text-amber-300">{siweErr}</div>}

                    {/* CTAs */}
                    {!siweSession && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          disabled={isBusy}
                          onClick={doConnectAndSiwe}
                          className="bg-gradient-to-r from-violet-400 to-fuchsia-500 text-black hover:opacity-90"
                        >
                          {isBusy
                            ? phase === "signing"
                              ? "Signing…"
                              : phase === "verifying"
                              ? "Verifying…"
                              : "Connecting…"
                            : walletAddress
                            ? "Sign message"
                            : "Connect & sign"}
                        </Button>

                        <Button variant="outline" disabled={isBusy} onClick={resetSiwe} className="border-white/20 text-white hover:bg-white/10">
                          Reset
                        </Button>

                        {connectWithMetamask && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="outline"
                                disabled={isBusy}
                                onClick={async () => {
                                  setBusy(true);
                                  setPhase("connecting");
                                  try {
                                    await connectWithMetamask();
                                    await doConnectAndSiwe();
                                  } finally {
                                    setBusy(false);
                                  }
                                }}
                                className="border-white/20 text-white hover:bg-white/10"
                              >
                                MetaMask
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Use MetaMask then SIWE</TooltipContent>
                          </Tooltip>
                        )}

                        {connectWithWalletConnect && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="outline"
                                disabled={isBusy}
                                onClick={async () => {
                                  setBusy(true);
                                  setPhase("connecting");
                                  try {
                                    await connectWithWalletConnect();
                                    await doConnectAndSiwe();
                                  } finally {
                                    setBusy(false);
                                  }
                                }}
                                className="border-white/20 text-white hover:bg-white/10"
                              >
                                WalletConnect
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Use WalletConnect then SIWE</TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    )}

                    {ok && <div className="text-xs text-emerald-400">Connected successfully</div>}

                    {phase !== "idle" && !ok && isBusy && (
                      <MagicLoader
                        label={
                          phase === "signing"
                            ? "Waiting for signature…"
                            : phase === "verifying"
                            ? "Verifying session…"
                            : "Connecting wallet…"
                        }
                        sublabel={
                          phase === "signing"
                            ? "Confirm the SIWE message in your wallet"
                            : phase === "verifying"
                            ? "Hold on while we verify and start your session"
                            : "Your wallet may prompt you"
                        }
                      />
                    )}

                    {/* active session */}
                    {siweSession && (
                      <div className="flex items-center justify-between rounded-lg border border-white/12 bg-white/5 p-2 text-sm">
                        <div className="flex items-center gap-2">
                          <JazzAvatar address={siweSession.address} diameter={32} />
                          <span className="text-white/90">
                            Connected {shortAddress(siweSession.address)} on chain {siweSession.chainId}
                          </span>
                          <CopyButton value={siweSession.address} />
                        </div>
                        <div className="flex gap-2">
                          <Button variant="outline" onClick={disconnectSiwe} className="border-white/20 text-white hover:bg-white/10">
                            Disconnect
                          </Button>
                        </div>
                      </div>
                    )}

                    <div className="text-[11px] text-white/65">
                      No wallet? Install MetaMask or use another EVM wallet.
                    </div>
                  </div>
                ) : (
                  /* KEY TAB */
                  <div className="grid gap-4">
                    <div className="grid gap-1">
                      <Label className="text-xs text-white/70">Private key</Label>
                      <Input
                        value={key}
                        onChange={(e) => setKey(e.target.value.trim())}
                        placeholder="0x-prefixed 64-hex private key"
                        className="bg-white/5 border-white/15 text-white placeholder:text-white/40"
                      />
                      {!looksHex && key && (
                        <div className="text-xs text-white/70">Expecting 0x + 64 hex characters.</div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="remember-login"
                        checked={remember}
                        onCheckedChange={(v) => setRemember(Boolean(v))}
                      />
                      <Label htmlFor="remember-login" className="text-sm text-white/85">
                        Remember on this device
                      </Label>
                    </div>
                    <div className="flex gap-2 justify-end">
                      <Button
                        variant="outline"
                        onClick={() => {
                          logEvent("key.generate");
                          onGenerate(remember);
                        }}
                        className="border-white/20 text-white hover:bg-white/10"
                      >
                        Generate new
                      </Button>
                      <Button
                        onClick={() => {
                          logEvent("key.login");
                          onLogin(key.startsWith("0x") ? key : `0x${key}`, remember);
                        }}
                        disabled={!looksHex}
                        className="bg-gradient-to-r from-cyan-300 to-fuchsia-400 text-black hover:opacity-90"
                      >
                        Log in
                      </Button>
                    </div>
                  </div>
                )}

                <DialogFooter className="mt-5">
                  <Button variant="outline" onClick={() => onOpenChange(false)} className="border-white/20 text-white hover:bg-white/10">
                    Close
                  </Button>
                </DialogFooter>

                <div className="mt-3 text-[11px] leading-5 text-white/70">
                  BitMail verifies your wallet with a signed message (SIWE). Your data remains private and under your control.
                </div>
              </div>
            </div>
          </ElectricBorder>
        </div>
      </DialogContent>
    </Dialog>
  );
}
