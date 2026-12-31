import { identityPortrait, identityDetails } from '../src/identity.js';

const errors = {
  DRAINING: 'The race server is restarting. Try again in a few minutes.',
  PREVIEW_ACTIVE: 'This room is racing. Try again after the race.',
  NOT_READY: 'At least two players must be connected and everyone must be ready.',
  CAMPAIGN_ONLY: 'Choose Campaign to try the movement preview.',
  BAD_MESSAGE: 'The server could not read this request. Refresh and try again.',
  BAD_NAME: 'Use 1–16 letters, numbers, underscores or hyphens.',
  BAD_CODE: 'Check the six characters in your invite.',
  ROOM_NOT_FOUND: 'Room not found. Ask the host for a fresh invite.',
  ROOM_FULL: 'All eight seats are taken. Try another room.',
  NAME_TAKEN: 'Someone in this room already uses that name. Pick another.',
  ALREADY_IN_ROOM: 'Leave your current room before joining another.',
  NOT_IN_ROOM: 'Your seat is no longer active. Join the room again.',
  NOT_HOST: 'Only the current host can change the room.',
  STALE_REVISION: 'The room changed. Check the latest settings and try again.',
  BAD_RULES: 'Check the course and seed before saving.',
  BAD_TARGET: 'That player is no longer available.',
  RESUME_FAILED: 'Your seat expired. Join again with the room code.',
  RATE_LIMIT: 'Too many requests. Wait a moment and try again.',
  VERSION_MISMATCH: 'Your game and server use different versions. Refresh the game.',
  BUILD_MISMATCH: 'Your game and server use different builds. Refresh the game.',
  CONNECTION_ERROR: 'Could not reach the multiplayer server. Run npm run multiplayer and use the local link it prints.'
};

const statuses = {
  waking: 'Waking server…',
  connecting: 'Connecting…', connected: 'Connected', reconnecting: 'Reconnecting…',
  offline: 'Offline', expired: 'Seat expired', closed: ''
};

export function mountLobby({local=true,root,send,leave,back,inviteCode,inviteURL,courses,ranks,identity,playerName}) {
  let room, playerId, connection = 'closed', pending = false, destroyed = false;
  root.classList.add('pn','mpLobby');
  // Only static markup. Names, seeds and invite data are always text.
  root.innerHTML = `
    <header><button id="mpBack" type="button">← Menu</button>
      <span id="mpStatus" role="status"></span><span id="mpPing"></span></header>
    <h2 id="mpTitle" tabindex="-1">Private rooms</h2>
    <p class="mpIntro">Open a second tab on this computer to join. Private rooms support up to eight players. Ready up together to start a race.</p>
    <form id="mpEntry">
      <div class="mpGuest"><div id="mpAvatar"></div><label>Guest name<input id="mpName" maxlength="16" autocomplete="nickname" required
        placeholder="Your name" autocapitalize="off" spellcheck="false" aria-describedby="mpNameHelp"></label>
      </div>
      <small id="mpNameHelp">1–16 letters, numbers, underscores or hyphens</small>
      <button id="mpCreate" class="pri" type="submit">Create room</button>
      <div class="mpJoinRow">
        <label>Room code<input id="mpCode" autocomplete="off" maxlength="6" autocapitalize="characters"
          placeholder="6 characters" spellcheck="false"></label>
        <button id="mpJoin" type="submit">Join room</button>
      </div>
      <details id="mpRanked">
        <summary>Ranked rehearsal</summary>
        <small>Local 1v1 Sprint with disposable test ratings. Select a different seat in each tab.</small>
        <label>Test account<select id="mpAccount"></select></label>
        <button type="button" id="mpFind">Find opponent</button>
      </details>
    </form>
    <section id="mpRoom" hidden>
      <div class="mpShare">
        <div>Room code <strong id="mpRoomCode"></strong></div>
        <button id="mpCopy">Copy code</button><button id="mpLink">Copy invite link</button>
      </div>
      <input id="mpManual" aria-label="Copy this invite" readonly hidden>
      <div class="mpColumns">
        <section><h3>Players <span id="mpCount"></span></h3>
          <ul id="mpPlayers" aria-label="Players"></ul></section>
        <form id="mpRules">
          <h3>Race settings <button type="button" id="mpCup">Weekly Cup</button></h3>
          <fieldset id="mpFields">
            <label>Mode<select id="mpMode">
              <option value="campaign">Campaign</option>
              <option value="trials">Parkour Trials</option>
              <option value="classic">Classic Remix</option>
              <option value="mixed">Mixed Remix</option>
            </select></label>
            <label>Course<select id="mpCourse"></select></label>
            <label>Difficulty<select id="mpRank"></select></label>
            <label>Seed<input id="mpSeed" autocomplete="off" spellcheck="false" maxlength="32" placeholder="random"></label>
            <label>Rounds<select id="mpRounds">
              <option value="1">1 · Sprint</option>
              <option value="3">3 · Grand Prix</option>
              <option value="5">5 · Grand Prix</option>
            </select></label>
            <label>Time limit<select id="mpLimit"><option value="60">1 minute</option><option value="180" selected>3 minutes</option><option value="300">5 minutes</option><option value="900">15 minutes</option></select></label>
          </fieldset>
          <small id="mpRuleHelp" role="status"></small>
        </form>
      </div>
      <footer>
        <button id="mpLeave">Leave room</button>
        <span id="mpSummary" role="status"></span>
        <button class="pri" id="mpPreview" hidden>Start race</button>
        <button class="pri" id="mpReady">Ready up</button>
      </footer>
    </section>
    <p role="status" id="mpNotice"></p>
    ${local ? '' : '<a class="mpFeedback" href="https://github.com/Hridyansh177/Parkour_Labs/issues/new?template=beta.yml" target="_blank" rel="noopener noreferrer">Report a beta issue ↗</a>'}`;
  const connectionError = local ? errors.CONNECTION_ERROR : 'Could not reach the race server. Check your connection and try Create or Join again.';
  if (!local) {
    root.querySelector('#mpRanked').hidden=true;
    root.querySelector('.mpIntro').textContent='Invite up to seven friends. Share the room link or join with a six-character code.';
  }
  const get = name => root.querySelector('#mp'+name);
  const name = get('Name'), code = get('Code'), mode = get('Mode'), seed = get('Seed');
  if (playerName && /^[a-zA-Z0-9_-]{1,16}$/.test(playerName)) name.value = playerName;
  get('Avatar').innerHTML = identityPortrait(identity);
  const weekly = () => courses[Math.floor((Date.now()/86400000-4)/7)%courses.length];
  get('Cup').title = 'Three Campaign rounds starting at '+weekly().name+' · Changes Monday UTC';
  get('Cup').onclick = () => {
    if (!host() || saving || pending) return;
    mode.value='campaign';
    get('Course').value=weekly().id;
    get('Rounds').value='3';
    get('Limit').value='180';
    get('Rules').oninput({target:mode});
  };
  for(let i=1;i<=16;i++)get('Account').add(new Option('Test'+i,'Test'+i));
  for (const c of courses) get('Course').add(new Option(c.name,c.id));
  for (const r of ranks) get('Rank').add(new Option(r,r));
  code.value = String(inviteCode || '').toUpperCase();
  get('Back').onclick = back;
  let saveTimer, saving=false, edited=false, resync=false;
  const host = () => room?.hostId === playerId;
  const me = () => room?.players.find(p=>p.id === playerId);
  function notice(message='',error=false) {
    get('Notice').textContent = message;
    get('Notice').classList.toggle('mpError',error);
  }
  function draft() {
    const campaign = mode.value === 'campaign';
    if(mode.value==='trials')return {...room.rules,mode:'trials',rounds:1};
    return {mode:mode.value,...(room.rules.limitSeconds || get('Limit').value!=='180'?{limitSeconds:Number(get('Limit').value)}:{}),courseId:campaign?get('Course').value:room.rules.courseId,
      difficulty:campaign?room.rules.difficulty:get('Rank').value,
      rounds:Number(get('Rounds').value),seed:campaign?room.rules.seed:seed.value.trim() || 'random'};
  }
  function changed(rules) {
    return Object.keys(rules).some(k=>room.rules[k] !== rules[k]);
  }
  function controls() {
    const connecting = ['connecting','reconnecting','waking'].includes(connection);
    const busy = connecting || pending;
    get('Status').textContent = statuses[connection] || '';
    if (connection !== 'connected') get('Ping').textContent='';
    get('Back').hidden = !!room && connection === 'connected';
    get('Find').disabled = get('Create').disabled = get('Join').disabled = busy;
    if (!room) return;
    const locked = busy || connection !== 'connected';
    const dirty = host() && changed(draft());
    get('Fields').disabled = !host() || locked;
    get('Cup').hidden = !host();
    get('Cup').disabled = saving || locked;
    const invalid = dirty && !validSeed(draft());
    get('RuleHelp').textContent = !host() ? 'The host chooses the settings.' :
      invalid ? 'Seed accepts letters, numbers, underscores and hyphens.' :
      dirty || saving ? 'Saving settings...' : 'Auto-save on. Changes reset readiness.';
    get('RuleHelp').classList.toggle('mpInvalid',invalid);
    const campaign = mode.value === 'campaign';
    get('Course').parentElement.hidden = !campaign;
    get('Rank').parentElement.hidden = seed.parentElement.hidden = campaign || mode.value==='trials';
    get('Limit').parentElement.hidden = get('Rounds').parentElement.hidden = mode.value==='trials';
    const canPreview = host() && room.players.length >= 2 &&
      room.players.every(p => p.connected && p.ready);
    get('Preview').hidden = !canPreview;
    get('Preview').disabled = locked || saving || dirty;
    get('Ready').disabled = locked || saving || dirty || !me();
    get('Ready').textContent = saving ? 'Saving...' : me()?.ready ? 'Unready' : 'Ready up';
    get('Leave').disabled = busy;
    for (const b of get('Players').querySelectorAll('button')) b.disabled = locked || saving;
  }
  function submit(type,fields) {
    if (pending) return;
    notice();
    pending = true;
    controls();
    if (send(type,fields) === false) {
      pending = false;
      controls();
      notice(connectionError,true);
    }
  }
  function enter(join) {
    const guest = name.value.trim(), invite = code.value.trim().toUpperCase();
    if (!/^[a-zA-Z0-9_-]{1,16}$/.test(guest)) {
      name.focus(); return notice(errors.BAD_NAME,true);
    }
    if (join && !/^[A-Z0-9]{6}$/.test(invite)) {
      code.focus(); return notice(errors.BAD_CODE,true);
    }
    submit(join?'joinRoom':'createRoom',{name:guest,identity,...(join?{code:invite}:{})});
  }
  get('Entry').onsubmit = e => {
    e.preventDefault();
    enter(e.submitter === get('Join'));
  };
  get('Entry').onkeydown = e => {
    if (e.key === 'Enter' && !e.isComposing && (e.target === name || e.target === code)) {
      e.preventDefault();
      if (!get('Join').disabled) enter(e.target === code || !!code.value.trim());
    }
  };
  const validSeed = rules => /^[a-zA-Z0-9_-]{1,32}$/.test(rules.seed);
  function discardDraft() {
    clearTimeout(saveTimer);
    saving=edited=false;
  }
  function saveRules() {
    clearTimeout(saveTimer);
    if (!room || destroyed || !host() || pending || saving || connection!=='connected') return;
    const rules=draft();
    if (!changed(rules) || !validSeed(rules)) return;
    saving=true;
    edited=false;
    if (!send('setRules',{revision:room.revision,rules})) {
      saving=false;
      notice(connectionError,true);
    }
    controls();
  }
  // Coalesce typing and keep newer edits when an earlier save is acknowledged.
  get('Rules').oninput = e => {
    if (!room || !host()) return;
    clearTimeout(saveTimer);
    edited=true;
    notice();
    controls();
    saveTimer=setTimeout(saveRules,e.target===seed?450:100);
  };
  get('Rules').onsubmit = e => {e.preventDefault();saveRules();};
  get('Preview').onclick = () => submit('startPreview',{revision:room.revision});
  get('Ready').onclick = () => submit('ready',{ready:!me().ready});
  get('Leave').onclick = () => leave();
  async function copy(link) {
    const value = link ? inviteURL(room.code) : room.code;
    const manual = get('Manual');
    manual.hidden = true;
    try {
      await navigator.clipboard.writeText(value);
      if (!destroyed && room) notice(link?'Invite link copied.':'Room code copied.');
    } catch {
      if (destroyed || !room) return;
      manual.value = value;
      manual.hidden = false;
      manual.select();
      notice('Copy the selected text to share it.');
    }
  }
  get('Copy').onclick = () => copy(false);
  get('Link').onclick = () => copy(true);
  function roster() {
    const list = get('Players');
    list.replaceChildren();
    for (const p of room.players) {
      const li = document.createElement('li');
      const label = document.createElement('b'), state = document.createElement('span');
      const details = identityDetails(p.identity);
      const title = document.createElement('small');
      title.textContent = [details.rank, details.title].filter(Boolean).join(' · ');
      if (details.badges.length) li.title = details.badges.join(' · ');
      li.innerHTML = identityPortrait(p.identity);
      li.classList.toggle('mpSelf', p.id === playerId);
      label.textContent = p.name + (p.id === playerId?' (you)':'');
      label.append(title);
      state.textContent = !p.connected?'Rejoining':p.ready?'Ready':'Waiting';
      state.classList.toggle('mpYes',p.connected && p.ready);
      li.append(label);
      if (room.hostId === p.id) {
        const badge = document.createElement('strong');
        badge.textContent = 'Host';
        label.prepend(badge);
      }
      li.append(state);
      if (host() && p.id !== playerId) {
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = 'Remove';
        remove.setAttribute('aria-label','Remove '+p.name);
        remove.onclick = () => {
          if (confirm('Remove '+p.name+' from the room?')) submit('kick',{revision:room.revision,playerId:p.id});
        };
        li.append(remove);
      }
      list.append(li);
    }
    const total = room.players.length, ready = room.players.filter(p=>p.connected && p.ready).length;
    get('Count').textContent = total+' / 8';
    get('Summary').textContent = total < 2 ? 'Invite a friend to join' :
      ready === total ? 'Everyone is ready' : ready+' of '+total+' ready';
  }
  function screen(inRoom) {
    get('Entry').hidden = inRoom;
    get('Room').hidden = !inRoom;
    root.classList.toggle('mpJoined',inRoom);
    if (root.classList.contains('mpHome')) root.classList.toggle('home',!inRoom);
    get('Title').textContent = inRoom ? 'Private lobby' : 'Private rooms';
    get('Manual').hidden = true;
    if (inRoom) get('Title').focus();
    else name.focus();
  }
  function reset() {
    discardDraft();
    room = playerId = null;
    pending = false;
    screen(false);
  }
  function event(msg) {
    if (destroyed) return;
    pending = false;
    if (msg.type === 'simulationEnd') notice(msg.reason === 'SERVER_LAG' ? 'Preview stopped because the server fell behind.' : 'Back in the lobby. Ready up to go again.');
    else if (msg.type === 'joined') {
      playerId = msg.playerId;
      notice();
    } else if (msg.type === 'roomState') {
      const first = !room;
      const transfer = !first && room.hostId !== msg.room.hostId;
      const updated=!first && changed(msg.room.rules);
      if(first || transfer)discardDraft();
      if(updated)saving=false;
      const refresh = first || transfer || resync || (updated && !edited); resync=false;
      room = msg.room;
      if (first) screen(true);
      get('RoomCode').textContent = room.code;
      if (refresh) {
        mode.value = room.rules.mode;
        get('Course').value = room.rules.courseId;
        get('Rank').value = room.rules.difficulty;
        seed.value = room.rules.seed;
        get('Rounds').value = room.rules.rounds;
        get('Limit').value = room.rules.limitSeconds??180;
        if (!first && (!host() || transfer)) notice(host()?'You’re now the host.':'Room settings updated.');
      }
      roster();
      if(edited && !saving && host() && updated)saveRules();
    } else if (msg.type === 'left') {
      reset();
      notice(msg.reason === 'KICKED'?'The host removed you from the room.':msg.reason === 'REPLACED'?'Your seat reconnected elsewhere.':'You left the room.');
    } else if (msg.type === 'roomError' || msg.type === 'error') {
      if(saving) {
        saving=false;
        if(msg.code==='STALE_REVISION' && room && host()){
          clearTimeout(saveTimer);
          saveTimer=setTimeout(saveRules,150);
          return controls();
        }
      }
      if (['RESUME_FAILED','NOT_IN_ROOM'].includes(msg.code)) reset();
      notice((msg.code==='CONNECTION_ERROR'?connectionError:errors[msg.code]) || 'Could not complete that request. Try again.',true);
    }
    controls();
  }
  function status(value) {
    if (destroyed) return;
    if (connection === 'waking') notice();
    if (value === 'waking') notice('The server was idle. Starting it can take about a minute. You can leave this menu to cancel.');
    if(value==='reconnecting'){discardDraft();pending=false;resync=true;}
    connection = value;
    if (value === 'closed' || value === 'offline' || value === 'expired') {
      if (room || playerId) reset();
      pending = false;
      if (value === 'expired') notice(errors.RESUME_FAILED,true);
      if (value === 'offline' && !get('Notice').classList.contains('mpError')) notice(connectionError,true);
    }
    controls();
  }
  screen(false);
  controls();
  return {event,status,ping(ms){
    if (!destroyed && connection==='connected') get('Ping').textContent=ms+' ms';
  },destroy(){
    discardDraft();
    destroyed = true;
    root.replaceChildren();
    root.classList.remove('mpLobby','pn','mpJoined');
  }};
}
