import { formatarEndereco } from "@/services/endereco"
import { useEffect, useRef, useState } from "react"
import { ExternalLink, LocateFixed, MapPin } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function mapaSede(local: string) {
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(local.trim())
}

export function CampoSede({ value, onChange }: { value:string; onChange:(v:string)=>void }) {
  const [aviso, setAviso] = useState("")
  const [buscando, setBuscando] = useState(false)
  const pedido = useRef<AbortController | null>(null)
  useEffect(() => () => pedido.current?.abort(), [])

  async function localizar() {
    if (!navigator.geolocation) return setAviso("Digite o endereço da sede.")
    const controle = new AbortController()
    pedido.current = controle
    setBuscando(true)
    setAviso("Obtendo localização…")
    const limite = setTimeout(() => controle.abort(), 20000)
    try {
      const { coords } = await new Promise<GeolocationPosition>((ok, erro) =>
        navigator.geolocation.getCurrentPosition(ok, erro, {enableHighAccuracy:true, timeout:10000}))
      controle.signal.throwIfAborted()
      const params = new URLSearchParams({
        format:"jsonv2", zoom:"18", addressdetails:"1", "accept-language":"pt-BR",
        lat:coords.latitude.toFixed(5), lon:coords.longitude.toFixed(5)
      })
      const res = await fetch("https://nominatim.openstreetmap.org/reverse?" + params, {signal:controle.signal})
      const endereco = res.ok && formatarEndereco((await res.json()).address)
      if (!endereco) throw Error()
      if (pedido.current !== controle) return
      onChange(endereco)
      setAviso("Confira o endereço e o número antes de salvar.")
    } catch {
      if (pedido.current === controle) setAviso("Não foi possível localizar a rua. Preencha o endereço manualmente.")
    } finally {
      clearTimeout(limite)
      if (pedido.current === controle) setBuscando(false)
    }
  }
  return <div className="space-y-2">
    <Label htmlFor="sede" className="flex items-center gap-1.5 font-semibold"><MapPin className="h-4 w-4"/> Sede (opcional)</Label>
    <Input id="sede" type="text" value={value} placeholder="Ginásio, rua, número e cidade"
      onChange={e=>{pedido.current?.abort();pedido.current=null;setBuscando(false);setAviso("");onChange(e.target.value)}}/>
    <div className="flex flex-wrap items-center gap-x-5 text-xs font-semibold text-primary">
      <button className="inline-flex items-center gap-1 py-2" type="button" disabled={buscando} onClick={localizar}>
        <LocateFixed className="h-4 w-4"/> Usar localização atual
      </button>
      {value.trim() && <a className="inline-flex items-center gap-1 py-2" href={mapaSede(value)} target="_blank" rel="noreferrer">
        Conferir no Google Maps <ExternalLink className="h-3 w-3"/>
      </a>}
    </div>
    <p className="text-xs text-muted-foreground">Ao usar a localização, suas coordenadas são enviadas ao OpenStreetMap para consultar o endereço. <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© Colaboradores do OpenStreetMap</a></p>
    {aviso && <p role="status" className="text-xs text-muted-foreground">{aviso}</p>}
  </div>
}
