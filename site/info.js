rpc('get_state').then(s=>{if(s.cfg.contact)document.getElementById('contactLine').textContent=s.cfg.contact}).catch(()=>{});
