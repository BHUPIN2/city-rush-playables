import fs from 'node:fs'
import {build} from 'esbuild'
import {execFileSync} from 'node:child_process'
const read=path=>fs.readFileSync(path,'utf8').replace(/\r\n/g,'\n')
const compile=async entry=>(await build({entryPoints:[entry],bundle:true,write:false,minify:true,
  charset:'utf8',target:'es2020',format:'iife',legalComments:'inline'})).outputFiles[0].text
let font=''
for(const [name,dir,script,style,weight] of [['Racer','barlow-condensed','latin','italic',900],['Barlow','barlow','latin','normal',700],['Mukta','mukta','devanagari','normal',700]]){
 const data=fs.readFileSync('node_modules/@fontsource/'+dir+'/files/'+dir+'-'+script+'-'+weight+'-'+style+'.woff2')
 font+='@font-face{font-family:'+name+';font-weight:'+weight+';font-style:'+style+';src:url(data:font/woff2;base64,'+data.toString('base64')+') format("woff2")}'
}
const licenses=['three','@fontsource/barlow','@fontsource/barlow-condensed','@fontsource/mukta'].map(f=>read('node_modules/'+f+'/LICENSE')).join('\n')
const boot=await compile('src/start.js')
const html=read('src/shell.html').replace('/*FONT*/',()=>font).replace('/*START*/',()=>boot)
 .replace('</head>',()=>'<!--\n'+licenses.replace(/-->/g,'-- >')+'\n-->\n</head>')
fs.writeFileSync('index.html',html)
fs.writeFileSync('game.js',await compile('src/main.js'))
fs.mkdirSync('release',{recursive:true})
execFileSync(process.platform==='win32'?'python':'python3',['bundle.py'],{stdio:'inherit'})
