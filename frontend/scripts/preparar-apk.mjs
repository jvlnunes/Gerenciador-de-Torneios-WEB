import {readFileSync,copyFileSync,writeFileSync} from "node:fs"
import {join} from "node:path"
import {fileURLToPath} from "node:url"

const raiz=fileURLToPath(new URL("../",import.meta.url))
const pasta=join(raiz,"android/app/build/outputs/apk/debug")
const meta=JSON.parse(readFileSync(join(pasta,"output-metadata.json"),"utf8"))
const [{versionCode,versionName,outputFile}]=meta.elements
const gradle=readFileSync(join(raiz,"android/app/build.gradle"),"utf8")
if(meta.applicationId!=="com.volleyhub.local" || !/^\d+\.\d+(?:\.\d+)?$/.test(versionName) ||
 !Number.isSafeInteger(versionCode) || !gradle.includes('versionName "'+versionName+'"') ||
 Number(gradle.match(/versionCode\s+(\d+)/)?.[1])!==versionCode) throw Error("Compile o APK da versão atual primeiro.")
const arquivo="VolleyHub-"+versionName+".apk"
copyFileSync(join(pasta,outputFile),join(raiz,"downloads",arquivo))
writeFileSync(join(raiz,"../backend/src/android-release.json"),JSON.stringify({versionCode,versionName},null,2)+"\n")
console.log("APK e versão da API preparados para publicação:",arquivo)
