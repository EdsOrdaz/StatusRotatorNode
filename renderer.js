const { ipcRenderer } = require('electron');


document.getElementById('close-app').addEventListener('click', () => { window.close(); });
document.getElementById('minimize-app').addEventListener('click', () => { ipcRenderer.send('minimize-window'); });
document.getElementById('link-instrucciones').addEventListener('click', () => { ipcRenderer.send('open-instructions'); });

const loginView = document.getElementById('login-view');
const dashboardView = document.getElementById('dashboard-view');
const btnLogin = document.getElementById('btn-login');
const inputToken = document.getElementById('input-token');
const btnAddStatus = document.getElementById('btn-add-status');
const statusContainer = document.getElementById('status-container');
const emptyMsg = document.getElementById('empty-msg');
const btnExecute = document.getElementById('btn-execute');
const minutosSelect = document.getElementById('minutos-select');
const btnLogout = document.getElementById('btn-logout');

let discordToken = ''; 
let rotatorInterval = null; 
let countdownInterval = null; 
let isRunning = false; 
let currentStatusIndex = 0; 
let timeRemaining = 0; 
let activeEmojiBtn = null; 


const popover = document.createElement('div');
popover.className = 'emoji-popover hidden';
popover.innerHTML = `
    <div class="emoji-sidebar" id="emoji-sidebar"></div>
    <div class="emoji-content" id="emoji-content"></div>
`;
document.body.appendChild(popover);

const availableEmojis = ['🔥', '💀', '👽', '👾', '💻', '🎮', '👑', '🚀', '⚡', '🟢', '🔴', '⭐', '💎', '🤫', '😎', '😈', '💸', '🛠️', '⚙️', '🎯', '✅', '❌'];

function renderDefaultEmojis() {
    const content = document.getElementById('emoji-content');
    content.innerHTML = '';
    availableEmojis.forEach(emoji => {
        const span = document.createElement('span');
        span.className = 'emoji-item';
        span.innerText = emoji;
        span.onclick = () => {
            if (activeEmojiBtn) {
                activeEmojiBtn.innerText = emoji;
                activeEmojiBtn.dataset.emojiName = emoji;
                delete activeEmojiBtn.dataset.emojiId;
            }
            popover.classList.add('hidden');
        };
        content.appendChild(span);
    });
}


document.addEventListener('DOMContentLoaded', () => {
    const savedToken = localStorage.getItem('pwz_discord_token');
    if (savedToken) {
        inputToken.value = savedToken;
        loginConToken(savedToken);
    }
});

async function loginConToken(token) {
    btnLogin.innerText = 'Verificando...';
    btnLogin.disabled = true;

    try {
        const res = await fetch('https://discord.com/api/v9/users/@me', { headers: { 'Authorization': token } });
        if (!res.ok) throw new Error('Token inválido');

        const user = await res.json();
        discordToken = token; 
        
        localStorage.setItem('pwz_discord_token', token);

        const avatarUrl = user.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=256` : 'https://cdn.discordapp.com/embed/avatars/0.png';
        document.querySelector('.avatar').style.backgroundImage = `url('${avatarUrl}')`;
        document.querySelector('.user-details h3').innerText = user.global_name || user.username;
        document.querySelector('.user-details p').innerText = `@${user.username}`;

        const guildRes = await fetch('https://discord.com/api/v9/users/@me/guilds', { headers: { 'Authorization': token } });
        const settingsRes = await fetch('https://discord.com/api/v9/users/@me/settings', { headers: { 'Authorization': token } });

        let guilds = [];
        if (guildRes.ok) guilds = await guildRes.json();

        if (settingsRes.ok) {
            const settings = await settingsRes.json();
            if (settings.guild_folders) {
                let orderedIds = [];
                settings.guild_folders.forEach(folder => { if (folder.guild_ids) orderedIds.push(...folder.guild_ids); });
                guilds.sort((a, b) => {
                    let indexA = orderedIds.indexOf(a.id);
                    let indexB = orderedIds.indexOf(b.id);
                    if (indexA === -1) indexA = 999999; 
                    if (indexB === -1) indexB = 999999;
                    return indexA - indexB;
                });
            }
        }

        populateGuildSidebar(guilds);

        loginView.style.display = 'none';
        dashboardView.style.display = 'flex';
    } catch (error) {
        console.error("Error en login:", error);
        alert('El token guardado ya no sirve o expiró.');
        localStorage.removeItem('pwz_discord_token');
        btnLogin.innerText = 'Entrar con Token';
        btnLogin.disabled = false;
        inputToken.value = '';
    }
}

btnLogin.addEventListener('click', () => {
    const token = inputToken.value.trim();
    if (!token) return alert('¡Pon un token, mi apá!');
    loginConToken(token);
});


function populateGuildSidebar(guilds) {
    const sidebar = document.getElementById('emoji-sidebar');
    sidebar.innerHTML = '';

    const defaultBtn = document.createElement('div');
    defaultBtn.innerHTML = '⭐';
    defaultBtn.className = 'guild-icon';
    defaultBtn.style.display = 'flex';
    defaultBtn.style.justifyContent = 'center';
    defaultBtn.style.alignItems = 'center';
    defaultBtn.style.fontSize = '20px';
    defaultBtn.style.background = '#4a1c5e';
    defaultBtn.onclick = () => renderDefaultEmojis();
    sidebar.appendChild(defaultBtn);

    guilds.forEach(guild => {
        if (!guild.icon) return;
        const img = document.createElement('img');
        img.src = `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=64`;
        img.className = 'guild-icon';
        img.title = guild.name;
        img.onclick = () => loadGuildEmojis(guild.id);
        sidebar.appendChild(img);
    });
}

async function loadGuildEmojis(guildId) {
    const content = document.getElementById('emoji-content');
    content.innerHTML = '<p style="color:#aaa; font-size:12px; width:100%; text-align:center; margin-top:20px;">Cargando emojis...</p>';
    
    try {
        const res = await fetch(`https://discord.com/api/v9/guilds/${guildId}/emojis`, { headers: { 'Authorization': discordToken } });
        if (!res.ok) throw new Error('Sin acceso');
        
        const emojis = await res.json();
        content.innerHTML = '';
        
        if (emojis.length === 0) {
            content.innerHTML = '<p style="color:#aaa; font-size:12px; width:100%; text-align:center; margin-top:20px;">Este servidor no tiene emojis custom</p>';
            return;
        }

        emojis.forEach(e => {
            const ext = e.animated ? 'gif' : 'png';
            const img = document.createElement('img');
            img.src = `https://cdn.discordapp.com/emojis/${e.id}.${ext}`;
            img.className = 'emoji-img';
            img.title = `:${e.name}:`;
            
            img.onclick = () => {
                if (activeEmojiBtn) {
                    activeEmojiBtn.innerHTML = `<img src="${img.src}" style="width:24px; height:24px; object-fit:contain;">`;
                    activeEmojiBtn.dataset.emojiName = e.name;
                    activeEmojiBtn.dataset.emojiId = e.id;
                }
                popover.classList.add('hidden');
            };
            content.appendChild(img);
        });
    } catch (e) {
        content.innerHTML = '<p style="color:#ff4444; font-size:12px; width:100%; text-align:center; margin-top:20px;">Sin permisos para ver emojis</p>';
    }
}

function updatePlaceholders() {
    const inputs = statusContainer.querySelectorAll('.status-input');
    if (inputs.length === 0) {
        if (emptyMsg) emptyMsg.style.display = 'block';
    } else {
        if (emptyMsg) emptyMsg.style.display = 'none';
        inputs.forEach((input, index) => { input.placeholder = `Estatus #${index + 1}...`; });
    }
}

btnAddStatus.addEventListener('click', () => {
    const row = document.createElement('div');
    row.className = 'status-row';

    const btnEmoji = document.createElement('button');
    btnEmoji.className = 'btn-emoji';
    btnEmoji.innerText = '🔥'; 
    btnEmoji.dataset.emojiName = '🔥'; 
    
    btnEmoji.addEventListener('click', (e) => {
        activeEmojiBtn = btnEmoji;
        const rect = btnEmoji.getBoundingClientRect();
        
        const popoverHeight = 320; 
        const espacioAbajo = window.innerHeight - rect.bottom;

        if (espacioAbajo < popoverHeight) {
            popover.style.top = (rect.top - popoverHeight - 5) + 'px';
        } else {
            popover.style.top = (rect.bottom + 5) + 'px';
        }
        
        popover.style.left = Math.max(15, rect.left - 10) + 'px'; 
        
        popover.classList.remove('hidden');
        renderDefaultEmojis(); 
    });

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'status-input';
    
    const btnDelete = document.createElement('button');
    btnDelete.className = 'btn-delete';
    btnDelete.innerHTML = '✕';
    btnDelete.addEventListener('click', () => {
        row.remove();
        updatePlaceholders();
    });

    row.appendChild(btnEmoji);
    row.appendChild(input);
    row.appendChild(btnDelete);
    statusContainer.appendChild(row);
    
    updatePlaceholders();
    statusContainer.scrollTop = statusContainer.scrollHeight;
});

document.addEventListener('click', (e) => {
    if (!popover.contains(e.target) && !e.target.classList.contains('btn-emoji')) {
        popover.classList.add('hidden');
    }
});

async function sendStatusToDiscord(text, emojiName, emojiId) {
    if (!discordToken) return;
    try {
        const response = await fetch('https://discord.com/api/v9/users/@me/settings', {
            method: 'PATCH',
            headers: { 'Authorization': discordToken, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                custom_status: { text: text, emoji_name: emojiName, emoji_id: emojiId || null }
            })
        });
        if (response.ok) console.log(`[StatusRotator] Éxito: ${emojiName} "${text}"`);
    } catch (err) {
        console.error('Error enviando estatus:', err);
    }
}

function actualizarUIContador() {
    const mins = Math.floor(timeRemaining / 60);
    const secs = timeRemaining % 60;
    const formatedSecs = secs < 10 ? '0' + secs : secs;
    document.getElementById('time-left').innerText = `${mins}:${formatedSecs}`;
}

function detenerContador() {
    clearInterval(countdownInterval);
    document.getElementById('timer-display').style.display = 'none';
}

function iniciarContador(segundosTotales) {
    timeRemaining = segundosTotales;
    actualizarUIContador();
    document.getElementById('timer-display').style.display = 'block';

    countdownInterval = setInterval(() => {
        timeRemaining--;
        if (timeRemaining <= 0) {
            timeRemaining = segundosTotales; 
        }
        actualizarUIContador();
    }, 1000);
}

btnExecute.addEventListener('click', () => {
    if (isRunning) {
        clearInterval(rotatorInterval);
        detenerContador();
        isRunning = false;
        btnExecute.innerText = 'EJECUTAR STATUS ROTATOR';
        btnExecute.style.backgroundColor = '#0066ff';
        return;
    }

    const rows = statusContainer.querySelectorAll('.status-row');
    const statuses = Array.from(rows).map(row => {
        const btn = row.querySelector('.btn-emoji');
        return {
            text: row.querySelector('.status-input').value.trim(),
            emojiName: btn.dataset.emojiName,
            emojiId: btn.dataset.emojiId 
        };
    }).filter(status => status.text !== '');

    if (statuses.length === 0) return alert('¡Escribe al menos un estatus, mi loco!');

    isRunning = true;
    btnExecute.innerText = 'DETENER ROTATOR';
    btnExecute.style.backgroundColor = '#ff3333'; 

    currentStatusIndex = 0;
    sendStatusToDiscord(statuses[currentStatusIndex].text, statuses[currentStatusIndex].emojiName, statuses[currentStatusIndex].emojiId);

    const minutos = parseInt(minutosSelect.value);
    const segundosTotales = minutos * 60;
    
    iniciarContador(segundosTotales);
    
    rotatorInterval = setInterval(() => {
        currentStatusIndex++;
        if (currentStatusIndex >= statuses.length) currentStatusIndex = 0;
        
        sendStatusToDiscord(statuses[currentStatusIndex].text, statuses[currentStatusIndex].emojiName, statuses[currentStatusIndex].emojiId);
    }, segundosTotales * 1000);
});

btnLogout.addEventListener('click', () => {
    if (confirm('¿Seguro que quieres cerrar sesión y borrar tu token guardado?')) {
        if (isRunning) {
            clearInterval(rotatorInterval);
            detenerContador();
            isRunning = false;
            btnExecute.innerText = 'EJECUTAR STATUS ROTATOR';
            btnExecute.style.backgroundColor = '#0066ff';
        }

        localStorage.removeItem('pwz_discord_token');
        discordToken = '';
        
        inputToken.value = '';
        btnLogin.innerText = 'Entrar con Token';
        btnLogin.disabled = false;
        
        dashboardView.style.display = 'none';
        loginView.style.display = 'flex';
    }
});