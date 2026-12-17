/** Owns the entire platform boundary. The session never writes browser storage. */
export function createPlatform(ytgame, warn=()=>{}) {
  const cloud=Boolean(ytgame?.IN_PLAYABLES_ENV)
  const state={version:1,city:'nyc',best:{ktm:0,nyc:0},career:null}
  let canSave=false,dirty=false,pending=false,paused=false,ready=false
  let audioEnabled=ytgame?ytgame.system.isAudioEnabled():true
  let hooks={},wake=[],sent=0,committed=0
  // Score is the cumulative race earnings stored in the last confirmed save.
  async function sendScore(){
    if(paused||!cloud||committed<=sent||!ytgame.engagement?.sendScore)return
    const value=committed
    try{
      await ytgame.engagement.sendScore({value})
      sent=Math.max(value,sent)
    }catch{ /* A later save or resume will retry the committed value. */ }
  }
  const report=message=>{ warn(message); ytgame?.health?.logWarning?.() }
  function systemPause(){
    if(paused)return
    flush()
    paused=true
    hooks.pause?.()
  }
  function systemResume(){
    if(!paused)return
    paused=false
    hooks.resume?.()
    sendScore()
    for(const next of wake.splice(0))next()
    flush()
  }
  function audioChange(enabled){
    audioEnabled=Boolean(enabled)
    if(!paused)hooks.sound?.(audioEnabled)
  }
  if(ytgame){
    ytgame.system.onPause(systemPause)
    ytgame.system.onResume(systemResume)
    ytgame.system.onAudioEnabledChange(audioChange)
    ytgame.game.firstFrameReady()
  }
  async function load(){
    if(!cloud)return
    try{
      const text=await ytgame.game.loadData()
      if(text){
        const data=JSON.parse(text)
        if(!data||typeof data!=='object'||Array.isArray(data)||data.version>1)throw Error('Unknown save')
        state.city=data.city==='ktm'?'ktm':'nyc'
        for(const city of ['ktm','nyc']){
          const t=data.best?.[city]
          if(Number.isFinite(t)&&t>0&&t<86400)state.best[city]=t
        }
        state.career=data.career??(data.owned?data:null)
      }
      canSave=true
      if(dirty)flush()
    }catch{
      // An unavailable, malformed or newer save must never be replaced by defaults.
      report('Cloud save unavailable. Progress will last for this session.')
    }
  }
  async function flush(){
    if(!cloud||!canSave||pending||!dirty||paused)return
    pending=true
    dirty=false
    try{
      const value=state.career?.earned??0
      await ytgame.game.saveData(JSON.stringify(state))
      if(Number.isSafeInteger(value)&&value>committed){
        committed=value
        if(!paused)sendScore()
      }
    }catch{
      pending=false
      dirty=true
      if(!paused)report('Cloud save failed. Your next change will retry.')
      return
    }
    pending=false
    if(!paused)warn('')
    if(dirty&&!paused)flush()
  }
  const loaded=load()
  return {
    state,loaded,cloud,
    get paused(){return paused},
    get audioEnabled(){return audioEnabled},
    get saved(){return canSave},
    whenRunning(){return paused?new Promise(resolve=>wake.push(resolve)):Promise.resolve()},
    bind(callbacks){hooks=callbacks;hooks.sound?.(audioEnabled);if(paused)hooks.pause?.()},
    ready(){
      if(ready||paused)return
      ready=true
      if(ytgame)ytgame.game.gameReady()
    },
    change(){dirty=true;flush()},
    error(){ytgame?.health?.logError?.()}
  }
}
