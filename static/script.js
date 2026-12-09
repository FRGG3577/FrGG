document.addEventListener('DOMContentLoaded', () => {
    const tg = window.Telegram.WebApp;
    tg.ready(); tg.expand();

    let currentUserId = null;

    // ТЕМА
    const themeToggleBtn = document.getElementById('theme-toggle');
    if (localStorage.getItem('theme') === 'dark') {
        document.body.classList.add('dark-theme');
        themeToggleBtn.textContent = '☀️';
    }
    window.toggleTheme = function() {
        document.body.classList.toggle('dark-theme');
        if (document.body.classList.contains('dark-theme')) {
            localStorage.setItem('theme', 'dark'); themeToggleBtn.textContent = '☀️';
        } else {
            localStorage.setItem('theme', 'light'); themeToggleBtn.textContent = '🌙';
        }
    }

    // АВТОРИЗАЦИЯ
    fetch('/api/check_user', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData: tg.initData })
    }).then(res => res.json()).then(data => {
        if (data.status === 'ok') {
            currentUserId = data.user_id;
            document.getElementById('status').textContent = 'Авторизован';
            document.getElementById('greeting').textContent = `Привет, ${data.first_name}!`;
        }
    });

    // ГЛАВНАЯ
    fetch('/api/days').then(res => res.json()).then(data => document.getElementById('days-count').textContent = data.days);
    
    window.loadMoods = function() {
        fetch('/api/get_moods').then(res => res.json()).then(moods => {
            const ids = Object.keys(moods);
            if (ids.length >= 2) {
                document.querySelector('#my-mood .mood-emoji').textContent = moods[ids[0]] || '😐';
                document.querySelector('#partner-mood .mood-emoji').textContent = moods[ids[1]] || '😐';
            }
        });
    }
    loadMoods();
    
    window.setMood = function(emoji) {
        document.querySelector('#my-mood .mood-emoji').textContent = emoji;
        fetch('/api/mood', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: currentUserId, mood: emoji }) }).then(() => loadMoods());
    }
    
    window.sendHug = function() {
        const btn = document.getElementById('hug-button');
        btn.disabled = true; btn.textContent = 'Отправлено! 💌';
        if (typeof confetti === 'function') confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 }, colors: ['#ff477e', '#ff7096'] });
        fetch('/api/ping', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: currentUserId }) }).then(() => {
            showToast("Сигнал отправлен!");
            setTimeout(() => { btn.disabled = false; btn.textContent = '💖 Отправить сигнал'; }, 3000);
        });
    }

    // НАВИГАЦИЯ
    window.switchPage = function(pageName, element) {
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        document.getElementById(`page-${pageName}`).classList.add('active');
        document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
        element.classList.add('active');

        if (pageName === 'todo') loadEvents();
        if (pageName === 'games') { loadGameState(); loadSnakeRecords(); drawSnakeBoard(); }
        if (pageName === 'pet') { loadPet(); window.petInterval = setInterval(loadPet, 30000); }
        else { if(window.petInterval) clearInterval(window.petInterval); }
        if (pageName === 'photos') loadPhotos();
    }

    window.switchTab = function(tabName, element) {
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
        element.classList.add('active');
        document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
        document.getElementById(`tab-content-${tabName}`).classList.add('active');
        if (tabName === 'events') loadEvents();
        if (tabName === 'notes') loadNotes();
        if (tabName === 'wishes') loadWishes();
    }

    window.switchGameTab = function(gameName, element) {
        document.querySelectorAll('.tabs .tab-btn').forEach(btn => btn.classList.remove('active'));
        element.classList.add('active');
        document.querySelectorAll('.game-content').forEach(content => content.classList.remove('active'));
        document.getElementById(`game-${gameName}`).classList.add('active');
        if (gameName === 'snake') { loadSnakeRecords(); drawSnakeBoard(); }
    }

    // ДЕЛА (СОБЫТИЯ, ЗАПИСКИ, ХОТЕЛКИ)
    window.loadEvents = function() {
        fetch('/api/events').then(res => res.json()).then(events => {
            const list = document.getElementById('events-list'); list.innerHTML = '';
            const today = new Date(); today.setHours(0,0,0,0);
            if (events.length === 0) { list.innerHTML = '<p class="status-text">Пока нет событий.</p>'; return; }
            events.forEach(event => {
                const eventDate = new Date(event.date); const timeDiff = eventDate.getTime() - today.getTime(); const daysLeft = Math.ceil(timeDiff / (1000 * 3600 * 24));
                let daysText = ''; let colorClass = 'color: #666;';
                if (daysLeft === 0) { daysText = 'Сегодня! 🎉'; colorClass = 'color: #ff477e; font-weight: bold;'; }
                else if (daysLeft === 1) { daysText = 'Завтра 🔥'; colorClass = 'color: #ff477e; font-weight: bold;'; }
                else if (daysLeft > 0) { daysText = `Через ${daysLeft} дн.`; if (daysLeft <= 3) colorClass = 'color: #ff7f00;'; }
                else { daysText = 'Прошло'; colorClass = 'color: #999; text-decoration: line-through;'; }
                const dateParts = event.date.split('-'); const formatDate = `${dateParts[2]}.${dateParts[1]}`;
                list.innerHTML += `<li style="border-left-color: ${daysLeft <= 3 && daysLeft >= 0 ? '#ff477e' : '#a18cd1'};"><div><div style="font-weight: bold; margin-bottom: 4px;">${event.text}</div><div style="font-size: 12px; color: #888;">${formatDate} — <span style="${colorClass}">${daysText}</span></div></div><button class="delete-btn" onclick="deleteEvent('${event.id}')">×</button></li>`;
            });
        });
    }
    window.addEvent = function() {
        const text = document.getElementById('event-input').value; const date = document.getElementById('date-input').value;
        if (!text.trim() || !date) { showToast("Заполните поля!"); return; }
        fetch('/api/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: text, date: date }) }).then(() => { document.getElementById('event-input').value = ''; document.getElementById('date-input').value = ''; loadEvents(); showToast("Событие добавлено!"); });
    }
    window.deleteEvent = function(id) { fetch(`/api/events?id=${id}`, { method: 'DELETE' }).then(() => loadEvents()); }

    window.loadNotes = function() {
        fetch('/api/notes').then(res => res.json()).then(notes => {
            const list = document.getElementById('notes-list'); list.innerHTML = '';
            if(notes.length === 0) list.innerHTML = '<p class="status-text">Пока нет записок...</p>';
            notes.forEach(note => {
                list.innerHTML += `<div class="note-item" style="background:#fff9c4; padding:15px; border-radius:12px; margin-bottom:10px; text-align:left; box-shadow: 2px 2px 5px rgba(0,0,0,0.05); position: relative;"><p style="margin:0; font-size:15px;">${note.text}</p><small style="color:#999; font-size:11px;">${note.created_at ? new Date(note.created_at).toLocaleDateString() : ''}</small><button class="delete-btn" onclick="deleteNote('${note.id}')" style="position:absolute; top:10px; right:10px; color:#ff6b6b; background:none; border:none; font-size:18px; cursor:pointer;">×</button></div>`;
            });
        });
    }
    window.addNote = function() {
        const input = document.getElementById('note-input'); if (!input.value.trim()) return;
        fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ note: input.value }) }).then(() => { input.value = ''; loadNotes(); showToast("Записка оставлена!"); });
    }
    window.deleteNote = function(id) { if(confirm("Удалить эту записку?")) { fetch(`/api/notes?id=${id}`, { method: 'DELETE' }).then(() => loadNotes()); } }

    window.loadWishes = function() {
        fetch('/api/wishes').then(res => res.json()).then(wishes => {
            const list = document.getElementById('wishes-list'); list.innerHTML = '';
            if(wishes.length === 0) list.innerHTML = '<p class="status-text">Пока пусто...</p>';
            const myWishes = wishes.filter(w => w.user_id === currentUserId);
            const partnerWishes = wishes.filter(w => w.user_id !== currentUserId);
            if (myWishes.length > 0) {
                list.innerHTML += `<h3 style="font-size: 14px; color: var(--accent-pink); margin: 10px 0 5px;">Твои:</h3>`;
                myWishes.forEach(w => { list.innerHTML += `<li><span>${w.text}</span><button class="delete-btn" onclick="deleteWish('${w.id}')">×</button></li>`; });
            }
            if (partnerWishes.length > 0) {
                list.innerHTML += `<h3 style="font-size: 14px; color: var(--accent-lavender); margin: 15px 0 5px;">Партнёра:</h3>`;
                partnerWishes.forEach(w => { list.innerHTML += `<li style="border-left-color: var(--accent-lavender);"><span>${w.text}</span></li>`; });
            }
        });
    }
    window.addWishItem = function() {
        const input = document.getElementById('wish-input'); if (!input.value.trim() || !currentUserId) return;
        fetch('/api/wishes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: currentUserId, text: input.value }) }).then(() => { input.value = ''; loadWishes(); showToast("Добавлено!"); });
    }
    window.deleteWish = function(id) { fetch(`/api/wishes?id=${id}`, { method: 'DELETE' }).then(() => loadWishes()); }

    // ФОТО
    window.loadPhotos = function() {
        fetch('/api/photos').then(res => res.json()).then(photos => {
            const gallery = document.getElementById('photos-gallery'); gallery.innerHTML = '';
            if(photos.length === 0) gallery.innerHTML = '<p class="status-text">Пока нет фото...</p>';
            photos.forEach(photo => {
                gallery.innerHTML += `<div class="photo-item"><img src="${photo.image_data}" alt="Фото">${photo.user_id === currentUserId ? `<button class="delete-btn" onclick="deletePhoto('${photo.id}')">×</button>` : ''}</div>`;
            });
        });
    }
    window.uploadPhoto = function(event) {
        const file = event.target.files[0]; if (!file) return;
        const reader = new FileReader();
        reader.onload = function(e) {
            fetch('/api/photos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: currentUserId, image_data: e.target.result }) }).then(() => { loadPhotos(); showToast("Фото загружено!"); });
        };
        reader.readAsDataURL(file);
    }
    window.deletePhoto = function(id) { if(confirm("Удалить фото?")) { fetch(`/api/photos?id=${id}`, { method: 'DELETE' }).then(() => loadPhotos()); } }

    // ПИТОМЕЦ
    const petEmojis = { 'cat': '🐱', 'dog': '🐶', 'hamster': '🐹', 'bunny': '🐰' };
    
    window.loadPet = function() {
        fetch('/api/pet').then(res => res.json()).then(pet => {
            if (!pet) return;
            if (!pet.pet_type) {
                document.getElementById('pet-setup').style.display = 'block';
                document.getElementById('pet-main').style.display = 'none';
                return;
            }
            document.getElementById('pet-setup').style.display = 'none';
            document.getElementById('pet-main').style.display = 'block';
            
            const avatar = document.getElementById('pet-avatar');
            avatar.textContent = petEmojis[pet.pet_type] || '🐱';
            document.getElementById('hunger-bar').style.width = `${pet.hunger}%`;
            document.getElementById('clean-bar').style.width = `${pet.cleanliness}%`;
            document.getElementById('energy-bar').style.width = `${pet.energy}%`;
            document.getElementById('happiness-bar').style.width = `${pet.happiness}%`;

            if (pet.hunger < 20 || pet.cleanliness < 20 || pet.energy < 20) {
                avatar.style.animation = 'none'; avatar.style.filter = 'grayscale(50%)';
            } else {
                avatar.style.animation = 'breathe 2s infinite ease-in-out alternate'; avatar.style.filter = 'none';
            }
        });
    }

    window.selectPet = function(type) {
        fetch('/api/pet', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pet_type: type }) }).then(() => {
            loadPet(); showToast("Питомец выбран! 🎉");
            if (typeof confetti === 'function') confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
        });
    }

    window.petAction = function(action) {
        const avatar = document.getElementById('pet-avatar'); const originalText = avatar.textContent;
        if (action === 'feed') avatar.textContent = '😋';
        if (action === 'wash') avatar.textContent = '🛁';
        if (action === 'sleep') avatar.textContent = '😴';
        if (action === 'play') avatar.textContent = '😸';

        fetch('/api/pet/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: action }) }).then(() => {
            loadPet(); showToast("Действие выполнено!");
            if (typeof confetti === 'function') confetti({ particleCount: 30, spread: 40, origin: { y: 0.6 } });
            setTimeout(() => { if(avatar.textContent !== originalText) avatar.textContent = originalText; }, 1000);
        });
    }

    // ИГРЫ
    window.loadGameState = function() {
        fetch('/api/game/state').then(res => res.json()).then(state => {
            const boardElement = document.getElementById('game-board'); const statusElement = document.getElementById('game-status');
            if (!boardElement || !statusElement) return;
            if (boardElement.children.length === 0) { for (let i = 0; i < 9; i++) { const cell = document.createElement('div'); cell.className = 'cell'; cell.onclick = () => makeMove(i); boardElement.appendChild(cell); } }
            const board = state.board.split('');
            for (let i = 0; i < 9; i++) { const cell = boardElement.children[i]; cell.textContent = board[i] === '-' ? '' : board[i]; cell.className = 'cell' + (board[i] !== '-' ? ' ' + board[i] : ''); }
            if (state.winner === 'X') statusElement.innerHTML = '<span style="color:#ff477e; font-weight:bold; font-size:18px;">Победили Крестики! 🎉</span>';
            else if (state.winner === 'O') statusElement.innerHTML = '<span style="color:#a18cd1; font-weight:bold; font-size:18px;">Победили Нолики! 🎉</span>';
            else if (state.winner === 'Draw') statusElement.innerHTML = '<span style="color:#666; font-weight:bold; font-size:18px;">Ничья! 🤝</span>';
            else { const mySymbol = (currentUserId === '5475803324') ? 'X' : 'O'; if (state.turn === mySymbol) statusElement.innerHTML = '<span style="color:#333; font-weight:bold;">Твой ход</span>'; else statusElement.innerHTML = '<span style="color:#888;">Ход партнёра...</span>'; }
        });
    }
    window.makeMove = function(index) {
        if (!currentUserId) return;
        fetch('/api/game/move', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ index: index, user_id: currentUserId }) }).then(res => res.json()).then(data => { if (data.error) showToast(data.error); else loadGameState(); });
    }
    window.resetGame = function() { fetch('/api/game/reset', { method: 'POST' }).then(() => { loadGameState(); showToast("Игра начата!"); }); }

    const canvas = document.getElementById('snake-canvas');
    let ctxSnake = canvas ? canvas.getContext('2d') : null;
    let snake = [], dir = {}, food = {}, scoreSnake = 0, snakeInterval = null;
    const box = 15;

    window.drawSnakeBoard = function() {
        if (!ctxSnake) return;
        ctxSnake.fillStyle = document.body.classList.contains('dark-theme') ? "#1a1a2e" : "#fdfdfd"; 
        ctxSnake.fillRect(0, 0, canvas.width, canvas.height);
        ctxSnake.strokeStyle = document.body.classList.contains('dark-theme') ? "#2a2a4e" : "#f0f0f0";
        for(let i=0; i<canvas.width; i+=box) {
            ctxSnake.beginPath(); ctxSnake.moveTo(i, 0); ctxSnake.lineTo(i, canvas.height); ctxSnake.stroke();
            ctxSnake.beginPath(); ctxSnake.moveTo(0, i); ctxSnake.lineTo(canvas.width, i); ctxSnake.stroke();
        }
    }

    window.startSnake = function() {
        if (!ctxSnake) return;
        snake = [{x: 9*box, y: 10*box}]; dir = {x: 0, y: 0}; food = getRandomFood(); scoreSnake = 0;
        document.getElementById('my-score-snake').textContent = "0";
        if (snakeInterval) clearInterval(snakeInterval);
        snakeInterval = setInterval(drawSnake, 150);
    }

    function getRandomFood() { return { x: Math.floor(Math.random() * 20) * box, y: Math.floor(Math.random() * 20) * box }; }

    function drawSnake() {
        if (!ctxSnake) return;
        drawSnakeBoard();
        ctxSnake.fillStyle = "#ff9a9e"; ctxSnake.beginPath(); ctxSnake.arc(food.x + box/2, food.y + box/2, box/2 - 1, 0, Math.PI*2); ctxSnake.fill();

        if (dir.x !== 0 || dir.y !== 0) {
            let headX = snake[0].x + dir.x; let headY = snake[0].y + dir.y;
            snake.unshift({x: headX, y: headY});
            if (headX === food.x && headY === food.y) { scoreSnake++; document.getElementById('my-score-snake').textContent = scoreSnake; food = getRandomFood(); } else { snake.pop(); }
            if (headX < 0 || headX >= canvas.width || headY < 0 || headY >= canvas.height || snake.slice(1).some(s => s.x === headX && s.y === headY)) { clearInterval(snakeInterval); showToast("Игра окончена! Счет: " + scoreSnake); return; }
        }
        snake.forEach((s, i) => { ctxSnake.fillStyle = i === 0 ? "#a18cd1" : "#d1d1ff"; ctxSnake.fillRect(s.x + 1, s.y + 1, box-2, box-2); });
    }

    window.changeDir = function(direction) {
        if (direction === 'up' && dir.y === 0) dir = {x: 0, y: -box};
        if (direction === 'down' && dir.y === 0) dir = {x: 0, y: box};
        if (direction === 'left' && dir.x === 0) dir = {x: -box, y: 0};
        if (direction === 'right' && dir.x === 0) dir = {x: box, y: 0};
    }

    document.addEventListener('keydown', e => {
        if (e.key === "ArrowUp") changeDir('up');
        if (e.key === "ArrowDown") changeDir('down');
        if (e.key === "ArrowLeft") changeDir('left');
        if (e.key === "ArrowRight") changeDir('right');
    });

    let snakeTouchX = 0, snakeTouchY = 0;
    if (canvas) {
        canvas.addEventListener('touchstart', e => { snakeTouchX = e.touches[0].clientX; snakeTouchY = e.touches[0].clientY; }, {passive: true});
        canvas.addEventListener('touchend', e => {
            const diffX = e.changedTouches[0].clientX - snakeTouchX; const diffY = e.changedTouches[0].clientY - snakeTouchY;
            if (Math.abs(diffX) > Math.abs(diffY)) { if (diffX > 20) changeDir('right'); else if (diffX < -20) changeDir('left'); }
            else { if (diffY > 20) changeDir('down'); else if (diffY < -20) changeDir('up'); }
        }, {passive: true});
    }

    window.saveScoreSnake = function() { if (!currentUserId || scoreSnake === 0) return; fetch('/api/snake/score', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: currentUserId, score: scoreSnake }) }).then(() => { showToast("Рекорд сохранен!"); loadSnakeRecords(); }); }
    window.loadSnakeRecords = function() { fetch('/api/snake/records').then(res => res.json()).then(records => { const myRec = records.find(r => r.user_id === currentUserId); const partnerRec = records.find(r => r.user_id !== currentUserId); if(document.getElementById('my-score-snake')) document.getElementById('my-score-snake').textContent = myRec ? myRec.score : 0; if(document.getElementById('partner-score-snake')) document.getElementById('partner-score-snake').textContent = partnerRec ? partnerRec.score : 0; }); }

    function showToast(text) { const toast = document.getElementById('toast'); toast.textContent = text; toast.style.bottom = '80px'; setTimeout(() => { toast.style.bottom = '-100px'; }, 3000); }
});