import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import { Keyboard } from "@capacitor/keyboard";

export async function atualizarBarraStatus(escuro: boolean) {
  if (!Capacitor.isNativePlatform()) return;
  await StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
  await StatusBar.setStyle({ style: escuro ? Style.Dark : Style.Light }).catch(() => {});
  const cor = getComputedStyle(document.documentElement).getPropertyValue("--background").trim();
  const rgb = (() => {
    const el=document.createElement("canvas").getContext("2d")!; el.fillStyle=cor; return el.fillStyle;
  })();
  await StatusBar.setBackgroundColor({ color: rgb }).catch(() => {});
  await Keyboard.setAccessoryBarVisible({ isVisible: true }).catch(() => {});
}
