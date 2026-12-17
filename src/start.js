import {createPlatform} from './platform.js'
const problem=text=>{
  const node=document.getElementById('cloudStatus')
  node.textContent=text
  node.hidden=!text
}
window.cityPlatform=createPlatform(window.ytgame,problem)
window.addEventListener('error',()=>{
  document.getElementById('loadtext').textContent='Unable to load the game. Please reopen it.'
  document.getElementById('loader').hidden=false
  window.cityPlatform.error()
})
