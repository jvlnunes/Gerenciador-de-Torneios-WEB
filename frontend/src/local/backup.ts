import { Capacitor } from "@capacitor/core";
import { localRequest } from "./repo";
export async function exportar(id: string) {
  const documento = await localRequest<object>("/torneios/" + id + "/backup");
  const painel = Object.fromEntries(
    Object.keys(localStorage)
      .filter((key) => key === "fases_torneio_" + id || key.startsWith("grupos_fase_" + id + "_"))
      .map((key) => [key, JSON.parse(localStorage.getItem(key) ?? "null")]),
  );
  const data = JSON.stringify({ ...documento, painel }, null, 2);
  const path = "volleyhub-" + id + ".json";
  if (Capacitor.isNativePlatform()) {
    const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
    const { Share } = await import("@capacitor/share");
    const { uri } = await Filesystem.writeFile({
      directory: Directory.Cache,
      path,
      data,
      encoding: Encoding.UTF8,
    });
    await Share.share({ files: [uri], title: "Backup do torneio" });
    return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
  link.download = path;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
