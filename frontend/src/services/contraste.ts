function luminancia(hex: string) {
  if (!/^#([a-f\d]{3}|[a-f\d]{6})$/i.test(hex)) return undefined
  const cor = hex.length === 4 ? hex.slice(1).replace(/./g, "$&$&") : hex.slice(1)
  return [0.2126,0.7152,0.0722].reduce((soma,peso,i) => {
    const c = parseInt(cor.slice(i*2,i*2+2),16)/255
    return soma + peso*(c<=0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4)
  },0)
}

export function corDoTexto(fundo: string, preferida?: string) {
  const l = luminancia(fundo)
  if (l === undefined) return "#ffffff"
  const p = preferida && luminancia(preferida)
  if (preferida && typeof p === "number" && (Math.max(l,p)+0.05)/(Math.min(l,p)+0.05)>=4.5) return preferida
  return (l+0.05)**2 > 0.0525 ? "#000000" : "#ffffff"
}
