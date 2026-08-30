const $=s=>document.querySelector(s);
async function api(url,opt={}){const r=await fetch(url,{headers:{"Content-Type":"application/json"},...opt});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"Request failed");return d}
async function loadTournaments(){
  const ts=await api("/api/tournaments");
  $("#tournamentGrid").innerHTML=ts.length?ts.map(t=>`
    <article class="tcard">
      <h3>${esc(t.title)}</h3><p>${esc(t.mode)} · ${esc(t.map)}</p>
      <div class="price">₹${Number(t.entry_fee).toLocaleString("en-IN")}</div>
      <p>Prize pool: ₹${Number(t.prize_pool).toLocaleString("en-IN")}<br>Max teams: ${t.max_teams}<br>Status: ${esc(t.status)}</p>
      <button class="btn" onclick="choose(${t.id})">Register</button>
    </article>`).join(""):"<p class='muted'>No tournaments yet. Admin can create the first one.</p>";
  $("#tournament_id").innerHTML=ts.map(t=>`<option value="${t.id}">${esc(t.title)} — ₹${t.entry_fee}</option>`).join("");
}
function choose(id){$("#tournament_id").value=id;location.hash="register";$("#registerForm").scrollIntoView({behavior:"smooth"})}
$("#registerForm").addEventListener("submit",async e=>{
  e.preventDefault();const data=Object.fromEntries(new FormData(e.target));
  try{const d=await api("/api/register",{method:"POST",body:JSON.stringify(data)});$("#regMsg").textContent=d.message;e.target.reset();loadTournaments()}catch(err){$("#regMsg").textContent=err.message}
});
$("#loginForm").addEventListener("submit",async e=>{
  e.preventDefault();const data=Object.fromEntries(new FormData(e.target));
  try{await api("/api/login",{method:"POST",body:JSON.stringify(data)});$("#loginMsg").textContent="Logged in.";showDashboard()}catch(err){$("#loginMsg").textContent=err.message}
});
async function showDashboard(){
  $("#dashboard").classList.remove("hidden");
  const s=await api("/api/admin/stats");$("#stats").innerHTML=`<div class="stat"><b>${s.tournaments}</b>Tournaments</div><div class="stat"><b>${s.registrations}</b>Registrations</div><div class="stat"><b>${s.pending}</b>Pending payments</div>`;
  const regs=await api("/api/registrations");
  $("#registrations").innerHTML=regs.length?regs.map(r=>`<div class="row"><div><b>${esc(r.team_name)}</b><br>${esc(r.tournament_title)}<br>Captain: ${esc(r.captain_name)} · UID: ${esc(r.ff_uid)}<br>Payment ref: ${esc(r.payment_ref||"—")} · <b>${esc(r.payment_status)}</b></div><div class="actions"><button class="btn" onclick="pay(${r.id},'Approved')">Approve</button><button class="btn ghost" onclick="pay(${r.id},'Rejected')">Reject</button></div></div>`).join(""):"<p class='muted'>No registrations.</p>";
  const ts=await api("/api/tournaments");
  $("#adminTournaments").innerHTML=ts.map(t=>`<div class="row"><div><b>${esc(t.title)}</b><br>Entry ₹${t.entry_fee} · Prize ₹${t.prize_pool}<br>Room: ${esc(t.room_id||"Not set")}</div><div class="actions"><button class="btn ghost" onclick="room(${t.id})">Set Room</button><button class="btn ghost danger" onclick="delT(${t.id})">Delete</button></div></div>`).join("");
}
$("#createForm").addEventListener("submit",async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));try{await api("/api/tournaments",{method:"POST",body:JSON.stringify(d)});e.target.reset();loadTournaments();showDashboard()}catch(err){alert(err.message)}});
async function pay(id,status){await api("/api/registrations/"+id+"/payment",{method:"PATCH",body:JSON.stringify({status})});showDashboard()}
async function room(id){const room_id=prompt("Room ID");if(room_id===null)return;const room_password=prompt("Room Password")||"";await api("/api/tournaments/"+id+"/room",{method:"PATCH",body:JSON.stringify({room_id,room_password})});showDashboard()}
async function delT(id){if(confirm("Delete this tournament and its registrations?")){await api("/api/tournaments/"+id,{method:"DELETE"});loadTournaments();showDashboard()}}
async function logout(){await api("/api/logout",{method:"POST"});$("#dashboard").classList.add("hidden")}
function esc(v){return String(v??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[m]))}
loadTournaments();api("/api/me").then(x=>{if(x.admin)showDashboard()});
