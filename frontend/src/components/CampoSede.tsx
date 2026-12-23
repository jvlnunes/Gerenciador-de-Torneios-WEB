import { useState } from "react"
import { ExternalLink, LocateFixed, MapPin } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function mapaSede(local: string) {
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(local.trim())
}

export function CampoSede({ value, onChange }: { value:string; onChange:(v:string)=>void }) {
  const [aviso, setAviso] = useState("")
  function localizar() {
    if (!navigator.geolocation) return setAviso("Digite o endereço ou as coordenadas da sede.")
    setAviso("Obtendo localização…")
    navigator.geolocation.getCurrentPosition(({coords}) => {
      onChange([coords.latitude.toFixed(6), coords.longitude.toFixed(6)].join(", "))
      setAviso("Confira o ponto no mapa antes de salvar.")
    }, () => setAviso("Localização indisponível. Você pode preencher o endereço manualmente."),
    {enableHighAccuracy:true,timeout:10000})
  }
  return <div className="space-y-2">
    <Label htmlFor="sede" className="flex items-center gap-1.5 font-semibold"><MapPin className="h-4 w-4"/> Sede (opcional)</Label>
    <Input id="sede" type="text" value={value} placeholder="Ginásio, rua, número e cidade ou coordenadas"
      onChange={e=>{setAviso("");onChange(e.target.value)}}/>
    <div className="flex flex-wrap items-center gap-x-5 text-xs font-semibold text-primary">
      <button className="inline-flex items-center gap-1 py-2" type="button" onClick={localizar}>
        <LocateFixed className="h-4 w-4"/> Usar localização atual
      </button>
      {value.trim() && <a className="inline-flex items-center gap-1 py-2" href={mapaSede(value)} target="_blank" rel="noreferrer">
        Conferir no Google Maps <ExternalLink className="h-3 w-3"/>
      </a>}
    </div>
    {aviso && <p role="status" className="text-xs text-muted-foreground">{aviso}</p>}
  </div>
}
