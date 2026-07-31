/* =====================================================================
   Lumen — Super Modern To-Do (vanilla JS)
   Sections:
     1. DOM cache
     2. State & storage
     3. Utilities
     4. Rendering
     5. Event handlers
     6. Command palette
     7. Focus timer (Pomodoro)
     8. Toasts
     9. Keyboard shortcuts
    10. Init
   ===================================================================== */

(() => {
    'use strict';

    /* ============ 1. DOM cache ============ */
    const $ = (id) => document.getElementById(id);

    const dom = {
        form:           $('taskForm'),
        input:          $('taskInput'),
        description:    $('taskDescription'),
        dueDate:        $('taskDueDate'),
        priority:       $('taskPriority'),
        prioritySeg:    $('prioritySeg'),
        category:       $('taskCategory'),
        categoryList:   $('categoryList'),
        composerToggle: $('composerToggle'),
        composerExtras: $('composerExtras'),
        addTaskBtn:     $('addTaskBtn'),

        searchInput:    $('searchInput'),
        sortSelect:     $('sortSelect'),
        filterButtons:  document.querySelectorAll('.chip[data-filter]'),

        taskList:       $('taskList'),
        taskTemplate:   $('taskItemTemplate'),
        emptyState:     $('emptyState'),
        emptyText:      $('emptyText'),

        // Dashboard
        ring:           $('ring'),
        ringNum:        $('ringNum'),
        ringTotal:      $('ringTotal'),
        statTotal:      $('statTotal'),
        statCompleted:  $('statCompleted'),
        statRemaining:  $('statRemaining'),
        statPercent:    $('statPercent'),
        statStreak:     $('statStreak'),

        // Hero
        todayChip:      $('todayLabel'),
        greeting:       $('greetingLabel'),
        heroCount:      $('heroCount'),
        heroSub:        $('heroSub'),

        // Bulk
        bulkActions:    $('bulkActions'),
        bulkHint:       $('bulkHint'),
        markAllBtn:     $('markAllBtn'),
        clearCompletedBtn: $('clearCompletedBtn'),

        // Theme
        themeToggle:    $('themeToggle'),

        // Focus
        focusBtn:       $('focusBtn'),
        focusPanel:     $('focusPanel'),
        focusClose:     $('focusClose'),
        focusStart:     $('focusStart'),
        focusReset:     $('focusReset'),
        focusLength:    $('focusLength'),
        focusTime:      $('focusTime'),
        focusRingFill:  $('focusRingFill'),

        // Palette
        palette:        $('palette'),
        paletteInput:   $('paletteInput'),
        paletteList:    $('paletteList'),
        cmdBtn:         $('cmdBtn'),

        // Toasts
        toastStack:     $('toastStack'),
    };

    /* ============ 2. State & storage ============ */
    const state = {
        tasks: [],
        filter: 'all',
        sort: 'created-desc',
        search: '',
        theme: 'dark',
        editingId: null,
        focus: { running: false, total: 25 * 60, remaining: 25 * 60, intervalId: null },
        paletteIndex: 0,
    };

    const STORAGE_KEY = 'lumen.tasks.v2';
    const THEME_KEY   = 'lumen.theme.v2';
    const STREAK_KEY  = 'lumen.streak.v2';

    const storage = {
        load(key, fallback) {
            try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
            catch { return fallback; }
        },
        save(key, val) {
            try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* ignore */ }
        },
    };

    /* ============ 3. Utilities ============ */
    const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const escapeHtml = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const truncate = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

    const formatDate = (iso) => {
        if (!iso) return '';
        const d = new Date(iso + 'T00:00:00');
        return isNaN(d) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    };

    const friendlyDate = (iso) => {
        if (!iso) return { label: '', status: 'normal' };
        const today = new Date(); today.setHours(0,0,0,0);
        const d = new Date(iso + 'T00:00:00');
        if (isNaN(d)) return { label: '', status: 'normal' };
        const diff = Math.round((d - today) / 86400000);
        if (diff === 0)  return { label: 'Today',     status: 'soon' };
        if (diff === 1)  return { label: 'Tomorrow',  status: 'soon' };
        if (diff === -1) return { label: 'Yesterday', status: 'overdue' };
        if (diff < 0)    return { label: `${formatDate(iso)} · Overdue`, status: 'overdue' };
        if (diff <= 3)   return { label: formatDate(iso),                status: 'soon' };
        return { label: formatDate(iso), status: 'normal' };
    };

    const priorityWeight = (p) => ({ high: 0, medium: 1, low: 2 }[p] ?? 1);

    const sortTasks = (tasks, key) => {
        const list = [...tasks];
        switch (key) {
            case 'created-asc':  return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
            case 'created-desc': return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            case 'due-asc':      return list.sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
            case 'due-desc':     return list.sort((a, b) => (b.dueDate || '0000').localeCompare(a.dueDate || '0000'));
            case 'alpha-asc':    return list.sort((a, b) => a.title.localeCompare(b.title));
            case 'priority':     return list.sort((a, b) => priorityWeight(a.priority) - priorityWeight(b.priority));
            default: return list;
        }
    };

    const filterTasks = (tasks, filter, query) => {
        const q = query.trim().toLowerCase();
        return tasks.filter((t) => {
            if (filter === 'incomplete' && t.completed) return false;
            if (filter === 'completed'  && !t.completed) return false;
            if (filter === 'high'   && t.priority !== 'high')   return false;
            if (filter === 'medium' && t.priority !== 'medium') return false;
            if (filter === 'low'    && t.priority !== 'low')    return false;
            if (!q) return true;
            return (t.title + ' ' + (t.description || '') + ' ' + (t.category || '')).toLowerCase().includes(q);
        });
    };

    const visibleTasks = () => sortTasks(filterTasks(state.tasks, state.filter, state.search), state.sort);

    /* ============ 4. Rendering ============ */
    const buildTaskElement = (task) => {
        const node = dom.taskTemplate.content.firstElementChild.cloneNode(true);
        node.dataset.id = task.id;
        node.dataset.priority = task.priority || '';
        if (task.completed) node.classList.add('is-complete');
        if (state.editingId === task.id) node.classList.add('task--editing');

        node.querySelector('[data-field="title"]').textContent = task.title;

        const descEl = node.querySelector('[data-field="description"]');
        if (task.description) { descEl.textContent = task.description; descEl.hidden = false; }

        const prioEl = node.querySelector('[data-field="priority"]');
        if (task.priority) {
            prioEl.textContent = task.priority;
            prioEl.classList.add(`task__priority--${task.priority}`);
        } else { prioEl.hidden = true; }

        const metaEl = node.querySelector('[data-field="meta"]');
        const frag = document.createDocumentFragment();

        if (task.dueDate) {
            const { label, status } = friendlyDate(task.dueDate);
            const item = document.createElement('span');
            item.className = 'task__meta-item' + (status === 'overdue' ? ' task__meta-item--overdue' : status === 'soon' ? ' task__meta-item--soon' : '');
            item.innerHTML = `
                <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>
                </svg><span>${escapeHtml(label)}</span>`;
            frag.appendChild(item);
        }

        if (task.category) {
            const item = document.createElement('span');
            item.className = 'task__meta-item';
            item.innerHTML = `
                <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>
                </svg><span>${escapeHtml(task.category)}</span>`;
            frag.appendChild(item);
        }

        if (task.createdAt) {
            const item = document.createElement('span');
            item.className = 'task__meta-item';
            const c = new Date(task.createdAt);
            item.title = 'Created ' + c.toLocaleString();
            item.innerHTML = `
                <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>
                </svg><span>${escapeHtml(c.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))}</span>`;
            frag.appendChild(item);
        }

        if (frag.childNodes.length) metaEl.appendChild(frag);

        if (state.editingId === task.id) {
            const body = node.querySelector('.task__body');
            const titleIn = document.createElement('input');
            titleIn.type = 'text'; titleIn.className = 'task__edit-input';
            titleIn.value = task.title; titleIn.maxLength = 160;

            const descIn = document.createElement('input');
            descIn.type = 'text'; descIn.className = 'task__edit-input';
            descIn.placeholder = 'Description (optional)';
            descIn.value = task.description || ''; descIn.maxLength = 240;

            const actions = document.createElement('div');
            actions.className = 'task__edit-actions';
            actions.innerHTML = `<button type="button" class="btn btn--primary" data-action="save">Save</button>
                <button type="button" class="btn btn--ghost" data-action="cancel">Cancel</button>`;

            body.insertBefore(titleIn, body.firstChild);
            const head = body.querySelector('.task__top');
            head.insertAdjacentElement('afterend', descIn);
            body.appendChild(actions);

            setTimeout(() => { titleIn.focus(); titleIn.select(); }, 0);

            const onKey = (e) => {
                if (e.key === 'Enter') { e.preventDefault(); saveEdit(task.id, titleIn.value, descIn.value); }
                if (e.key === 'Escape') { e.preventDefault(); cancelEdit(); }
            };
            titleIn.addEventListener('keydown', onKey);
            descIn.addEventListener('keydown', onKey);
        }

        return node;
    };

    const renderTasks = () => {
        const visible = visibleTasks();
        dom.taskList.replaceChildren();
        if (visible.length === 0) {
            dom.emptyState.hidden = false;
            const title = dom.emptyState.querySelector('.empty__title');
            if (state.search) {
                title.textContent = 'No matches';
                dom.emptyText.textContent = `Nothing found for “${state.search}”.`;
            } else if (state.filter !== 'all') {
                title.textContent = 'Empty here';
                dom.emptyText.textContent = 'No tasks match this filter.';
            } else {
                title.textContent = 'All clear';
                dom.emptyText.textContent = 'Add your first task to get started.';
            }
        } else {
            dom.emptyState.hidden = true;
            const frag = document.createDocumentFragment();
            visible.forEach((task, i) => {
                const el = buildTaskElement(task);
                el.style.animationDelay = (i * 30) + 'ms';
                frag.appendChild(el);
            });
            dom.taskList.appendChild(frag);
        }
        renderDashboard();
        renderBulk();
    };

    /** Update the ring chart, stat numbers, and the hero counter. */
    const renderDashboard = () => {
        const total = state.tasks.length;
        const done  = state.tasks.filter((t) => t.completed).length;
        const left  = total - done;
        const pct   = total === 0 ? 0 : Math.round((done / total) * 100);

        dom.statTotal.textContent     = total;
        dom.statCompleted.textContent = done;
        dom.statRemaining.textContent = left;
        dom.statPercent.textContent   = pct + '%';
        dom.ringNum.textContent       = pct;
        dom.ringTotal.textContent     = total;
        dom.heroCount.textContent     = left;

        // Animate ring (circumference ≈ 314.16 for r=50)
        const C = 2 * Math.PI * 50;
        const offset = C * (1 - pct / 100);
        dom.ring.querySelector('.ring__fill').setAttribute('stroke-dashoffset', String(offset));

        // Hero sub text
        if (total === 0)        dom.heroSub.textContent = 'Start by adding what matters most.';
        else if (left === 0)    dom.heroSub.textContent = 'Everything is done. Take a breath. ✦';
        else if (pct >= 50)     dom.heroSub.textContent = 'Over halfway there — keep going.';
        else                    dom.heroSub.textContent = `${left} task${left>1?'s':''} left. Let's ship them.`;

        // Streak — number of consecutive days ending today/yesterday with at least one completion
        dom.statStreak.textContent = computeStreak();
    };

    const renderBulk = () => {
        const visible = visibleTasks();
        const total = state.tasks.length;
        dom.bulkActions.hidden = visible.length === 0;
        dom.bulkHint.textContent = visible.length === 1
            ? '1 task'
            : `${visible.length} tasks` + (state.filter !== 'all' || state.search ? ` shown · ${total} total` : '');
    };

    const refreshCategoryDatalist = () => {
        const cats = [...new Set(state.tasks.map((t) => t.category).filter(Boolean))].sort();
        dom.categoryList.replaceChildren(...cats.map((c) => {
            const o = document.createElement('option'); o.value = c; return o;
        }));
    };

    /* ============ 5. Event handlers ============ */
    const handleAddTask = (e) => {
        e.preventDefault();
        const title = dom.input.value.trim();
        if (!title) { dom.input.focus(); toast('Please enter a task title.', { type: 'info' }); return; }

        const task = {
            id: uid(), title,
            description: dom.description.value.trim(),
            priority: dom.priority.value || 'medium',
            dueDate:  dom.dueDate.value || '',
            category: dom.category.value.trim(),
            completed: false,
            createdAt: new Date().toISOString(),
        };
        state.tasks.push(task);
        storage.save(STORAGE_KEY, state.tasks);
        refreshCategoryDatalist();
        renderTasks();

        dom.form.reset();
        dom.priority.value = 'medium';
        syncPrioritySeg('medium');
        if (!dom.composerExtras.hasAttribute('hidden')) {
            dom.composerExtras.setAttribute('hidden', '');
            dom.composerToggle.setAttribute('aria-expanded', 'false');
        }
        dom.input.focus();
        toast(`Added “${truncate(title, 32)}”`, { type: 'success' });
    };

    const handleToggle = (id) => {
        const t = state.tasks.find((x) => x.id === id);
        if (!t) return;
        t.completed = !t.completed;
        t.completedAt = t.completed ? new Date().toISOString() : null;
        storage.save(STORAGE_KEY, state.tasks);
        renderTasks();
        if (t.completed) {
            bumpStreakIfToday();
            toast(`Completed “${truncate(t.title, 32)}”`, { type: 'success' });
        }
    };

    const handleDelete = (id) => {
        const idx = state.tasks.findIndex((x) => x.id === id);
        if (idx === -1) return;
        const removed = state.tasks[idx];
        state.tasks.splice(idx, 1);
        storage.save(STORAGE_KEY, state.tasks);

        const card = dom.taskList.querySelector(`[data-id="${id}"]`);
        if (card) card.classList.add('is-leaving');
        setTimeout(() => { renderTasks(); refreshCategoryDatalist(); }, 200);

        toast(`Deleted “${truncate(removed.title, 32)}”`, {
            type: 'danger', duration: 4500,
            action: {
                label: 'Undo',
                onClick: () => {
                    state.tasks.splice(idx, 0, removed);
                    storage.save(STORAGE_KEY, state.tasks);
                    renderTasks();
                    refreshCategoryDatalist();
                    toast('Task restored', { type: 'success' });
                },
            },
        });
    };

    const startEdit  = (id) => { state.editingId = id; renderTasks(); };
    const cancelEdit = ()  => { state.editingId = null; renderTasks(); };
    const saveEdit   = (id, newTitle, newDesc) => {
        const t = state.tasks.find((x) => x.id === id);
        if (!t) return;
        const title = newTitle.trim();
        if (!title) { toast('Title cannot be empty.', { type: 'info' }); return; }
        t.title = title; t.description = (newDesc || '').trim();
        state.editingId = null;
        storage.save(STORAGE_KEY, state.tasks);
        renderTasks();
        toast('Task updated', { type: 'success' });
    };

    const handleSearch = (e) => { state.search = e.target.value; renderTasks(); };
    const handleFilterClick = (e) => {
        const btn = e.currentTarget;
        state.filter = btn.dataset.filter;
        dom.filterButtons.forEach((b) => {
            const active = b === btn;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-selected', String(active));
        });
        renderTasks();
    };
    const handleSortChange = (e) => { state.sort = e.target.value; renderTasks(); };

    const handleMarkAll = () => {
        const visible = visibleTasks().filter((t) => !t.completed);
        if (visible.length === 0) { toast('Nothing to mark — all done already.', { type: 'info' }); return; }
        const now = new Date().toISOString();
        visible.forEach((t) => { t.completed = true; t.completedAt = now; });
        storage.save(STORAGE_KEY, state.tasks);
        bumpStreakIfToday();
        renderTasks();
        toast(`Marked ${visible.length} task${visible.length>1?'s':''} done`, { type: 'success' });
    };

    const handleClearCompleted = () => {
        const remaining = state.tasks.filter((t) => !t.completed);
        const removed = state.tasks.length - remaining.length;
        if (removed === 0) { toast('No completed tasks to clear.', { type: 'info' }); return; }
        state.tasks = remaining;
        storage.save(STORAGE_KEY, state.tasks);
        renderTasks(); refreshCategoryDatalist();
        toast(`Cleared ${removed} completed task${removed>1?'s':''}`, { type: 'success' });
    };

    /* Theme */
    const applyTheme = (t) => {
        state.theme = t;
        document.documentElement.setAttribute('data-theme', t);
        storage.save(THEME_KEY, t);
    };
    const toggleTheme = () => applyTheme(state.theme === 'light' ? 'dark' : 'light');

    /* Drag & drop */
    let dragId = null;
    const onDragStart = (e) => {
        const li = e.target.closest('.task'); if (!li) return;
        dragId = li.dataset.id; li.classList.add('is-dragging');
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', dragId); } catch (_) {}
    };
    const onDragEnd = (e) => {
        const li = e.target.closest('.task');
        if (li) li.classList.remove('is-dragging');
        document.querySelectorAll('.task.drag-over').forEach((el) => el.classList.remove('drag-over'));
        dragId = null;
    };
    const onDragOver = (e) => {
        const li = e.target.closest('.task');
        if (!li || !dragId || li.dataset.id === dragId) return;
        e.preventDefault();
        document.querySelectorAll('.task.drag-over').forEach((el) => el.classList.remove('drag-over'));
        li.classList.add('drag-over');
    };
    const onDrop = (e) => {
        e.preventDefault();
        const target = e.target.closest('.task');
        if (!target || !dragId) return;
        const fromIdx = state.tasks.findIndex((t) => t.id === dragId);
        const toIdx   = state.tasks.findIndex((t) => t.id === target.dataset.id);
        if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;
        const [moved] = state.tasks.splice(fromIdx, 1);
        state.tasks.splice(toIdx, 0, moved);
        storage.save(STORAGE_KEY, state.tasks);
        renderTasks();
    };

    const toggleComposerExtras = () => {
        const hidden = dom.composerExtras.hasAttribute('hidden');
        if (hidden) { dom.composerExtras.removeAttribute('hidden'); dom.composerToggle.setAttribute('aria-expanded', 'true'); }
        else        { dom.composerExtras.setAttribute('hidden', '');  dom.composerToggle.setAttribute('aria-expanded', 'false'); }
    };

    /* Priority segmented control */
    const syncPrioritySeg = (val) => {
        dom.prioritySeg.querySelectorAll('.seg__btn').forEach((b) => {
            const active = b.dataset.value === val;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-checked', String(active));
        });
        dom.priority.value = val;
    };
    const handlePrioritySeg = (e) => {
        const btn = e.target.closest('.seg__btn');
        if (btn) syncPrioritySeg(btn.dataset.value);
    };

    /* Streak */
    const dayKey = (d) => {
        const dt = d || new Date();
        return dt.getFullYear() + '-' + (dt.getMonth() + 1) + '-' + dt.getDate();
    };
    const computeStreak = () => {
        const days = storage.load(STREAK_KEY, []);
        if (!days.length) return 0;
        const set = new Set(days);
        let streak = 0;
        const d = new Date(); d.setHours(0,0,0,0);
        // If today isn't in the set, start from yesterday so the streak survives until end of day
        if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1);
        while (set.has(dayKey(d))) { streak++; d.setDate(d.getDate() - 1); }
        return streak;
    };
    const bumpStreakIfToday = () => {
        const days = storage.load(STREAK_KEY, []);
        const k = dayKey();
        if (!days.includes(k)) { days.push(k); storage.save(STREAK_KEY, days); }
    };

    /* Header greeting + date */
    const renderHeader = () => {
        const d = new Date();
        const h = d.getHours();
        const greet = h < 5 ? 'Working late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 21 ? 'Good evening' : 'Working late';
        dom.greeting.textContent = greet;
        dom.todayChip.textContent = d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
    };

    /* ============ 6. Command palette ============ */
    const paletteCommands = () => [
        { group: 'Navigate', items: [
            { id: 'new',     label: 'Add a new task',         hint: 'N',     icon: '+',     run: () => dom.input.focus() },
            { id: 'search',  label: 'Search tasks',           hint: '/',     icon: '⌕',     run: () => dom.searchInput.focus() },
            { id: 'focus',   label: 'Toggle focus timer',     hint: 'F',     icon: '◉',     run: () => toggleFocus() },
        ]},
        { group: 'View', items: [
            { id: 'theme',   label: 'Toggle dark / light',    hint: 'T',     icon: '◐',     run: toggleTheme },
            { id: 'all',     label: 'Show all tasks',         hint: '1',     icon: '☰',     run: () => setFilter('all') },
            { id: 'active',  label: 'Show active only',       hint: '2',     icon: '◌',     run: () => setFilter('incomplete') },
            { id: 'done',    label: 'Show completed only',    hint: '3',     icon: '✓',     run: () => setFilter('completed') },
        ]},
        { group: 'Tasks', items: [
            { id: 'markall', label: 'Mark all visible as done',          icon: '✓', run: handleMarkAll },
            { id: 'clear',   label: 'Clear completed tasks',             icon: '⌫', run: handleClearCompleted },
        ]},
    ];

    const setFilter = (f) => {
        state.filter = f;
        dom.filterButtons.forEach((b) => {
            const active = b.dataset.filter === f;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-selected', String(active));
        });
        renderTasks();
    };

    const openPalette = () => {
        dom.palette.hidden = false;
        dom.paletteInput.value = '';
        state.paletteIndex = 0;
        renderPalette('');
        setTimeout(() => dom.paletteInput.focus(), 30);
    };
    const closePalette = () => { dom.palette.hidden = true; };

    const renderPalette = (query) => {
        const groups = paletteCommands();
        const q = query.trim().toLowerCase();
        const flat = [];
        dom.paletteList.replaceChildren();

        if (!q) {
            groups.forEach((g) => {
                if (!g.items.length) return;
                const head = document.createElement('div');
                head.className = 'palette__group';
                head.textContent = g.group;
                dom.paletteList.appendChild(head);
                g.items.forEach((item) => {
                    const el = paletteItemEl(item);
                    dom.paletteList.appendChild(el);
                    flat.push({ el, item });
                });
            });
        } else {
            groups.forEach((g) => {
                g.items
                    .filter((it) => it.label.toLowerCase().includes(q) || g.group.toLowerCase().includes(q))
                    .forEach((item) => {
                        const el = paletteItemEl(item);
                        dom.paletteList.appendChild(el);
                        flat.push({ el, item });
                    });
            });
            if (!flat.length) {
                const empty = document.createElement('div');
                empty.className = 'palette__empty';
                empty.textContent = 'No matching commands';
                dom.paletteList.appendChild(empty);
            }
        }
        state._flat = flat;
        if (flat.length) {
            flat[0].el.classList.add('is-active');
            state.paletteIndex = 0;
        }
    };

    const paletteItemEl = (item) => {
        const el = document.createElement('div');
        el.className = 'palette__item';
        el.innerHTML = `
            <span class="palette__item-icon">${escapeHtml(item.icon)}</span>
            <span class="palette__item-label">${escapeHtml(item.label)}</span>
            ${item.hint ? `<span class="palette__item-hint">${escapeHtml(item.hint)}</span>` : ''}`;
        el.addEventListener('click', () => { item.run(); closePalette(); });
        el.addEventListener('mouseenter', () => {
            const flat = state._flat || [];
            flat.forEach((f) => f.el.classList.remove('is-active'));
            el.classList.add('is-active');
            state.paletteIndex = flat.findIndex((f) => f.el === el);
        });
        return el;
    };

    const paletteKey = (e) => {
        const flat = state._flat || [];
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (flat.length) { flat.forEach((f) => f.el.classList.remove('is-active')); state.paletteIndex = (state.paletteIndex + 1) % flat.length; flat[state.paletteIndex].el.classList.add('is-active'); flat[state.paletteIndex].el.scrollIntoView({ block: 'nearest' }); }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (flat.length) { flat.forEach((f) => f.el.classList.remove('is-active')); state.paletteIndex = (state.paletteIndex - 1 + flat.length) % flat.length; flat[state.paletteIndex].el.classList.add('is-active'); flat[state.paletteIndex].el.scrollIntoView({ block: 'nearest' }); }
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (flat[state.paletteIndex]) { flat[state.paletteIndex].item.run(); closePalette(); }
        } else if (e.key === 'Escape') {
            e.preventDefault(); closePalette();
        }
    };

    /* ============ 7. Focus timer ============ */
    const formatMMSS = (sec) => {
        const m = Math.floor(sec / 60).toString().padStart(2, '0');
        const s = (sec % 60).toString().padStart(2, '0');
        return m + ':' + s;
    };
    const updateFocusUI = () => {
        dom.focusTime.textContent = formatMMSS(state.focus.remaining);
        const total = state.focus.total;
        const ratio = state.focus.remaining / total;
        const C = 2 * Math.PI * 44; // 276.46
        dom.focusRingFill.setAttribute('stroke-dashoffset', String(C * (1 - ratio)));
    };
    const setFocusLength = (mins) => {
        state.focus.total = mins * 60;
        state.focus.remaining = mins * 60;
        updateFocusUI();
    };
    const toggleFocus = () => {
        const hidden = dom.focusPanel.hasAttribute('hidden');
        if (hidden) {
            dom.focusPanel.removeAttribute('hidden');
            dom.focusBtn.classList.add('is-active');
            updateFocusUI();
        } else {
            stopFocus(true);
            dom.focusPanel.setAttribute('hidden', '');
            dom.focusBtn.classList.remove('is-active');
        }
    };
    const startFocus = () => {
        if (state.focus.running) {
            // pause
            clearInterval(state.focus.intervalId);
            state.focus.running = false;
            state.focus.intervalId = null;
            dom.focusStart.textContent = 'Resume';
            return;
        }
        state.focus.running = true;
        dom.focusStart.textContent = 'Pause';
        state.focus.intervalId = setInterval(() => {
            state.focus.remaining--;
            updateFocusUI();
            if (state.focus.remaining <= 0) {
                clearInterval(state.focus.intervalId);
                state.focus.running = false;
                state.focus.intervalId = null;
                dom.focusStart.textContent = 'Start';
                toast('Focus session complete. Take a break ✦', { type: 'success' });
                try { navigator.vibrate && navigator.vibrate(200); } catch (_) {}
            }
        }, 1000);
    };
    const stopFocus = (reset = false) => {
        if (state.focus.intervalId) { clearInterval(state.focus.intervalId); state.focus.intervalId = null; }
        state.focus.running = false;
        dom.focusStart.textContent = 'Start';
        if (reset) { state.focus.remaining = state.focus.total; updateFocusUI(); }
    };

    /* ============ 8. Toasts ============ */
    const toast = (message, opts = {}) => {
        const { type = 'info', action, duration = 3500 } = opts;
        const node = document.createElement('div');
        node.className = `toast toast--${type}`;
        node.setAttribute('role', 'status');
        const icon = type === 'success'
            ? '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>'
            : type === 'danger'
            ? '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/></svg>'
            : '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/></svg>';
        node.innerHTML = `<span class="toast__icon">${icon}</span><span class="toast__body">${escapeHtml(message)}</span>`;
        if (action) {
            const btn = document.createElement('button');
            btn.type = 'button'; btn.className = 'toast__action'; btn.textContent = action.label;
            btn.addEventListener('click', () => { action.onClick && action.onClick(); dismiss(); });
            node.appendChild(btn);
        }
        dom.toastStack.appendChild(node);
        let timer = setTimeout(dismiss, duration);
        function dismiss() { clearTimeout(timer); node.classList.add('is-leaving'); node.addEventListener('animationend', () => node.remove(), { once: true }); }
    };

    /* ============ 9. Keyboard shortcuts ============ */
    const inField = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);

    const handleShortcuts = (e) => {
        // ⌘K / Ctrl+K opens palette from anywhere
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            if (dom.palette.hidden) openPalette(); else closePalette();
            return;
        }

        if (!dom.palette.hidden) { paletteKey(e); return; }

        if (e.key === 'Escape') {
            if (state.editingId) { cancelEdit(); return; }
            if (state.search) { state.search = ''; dom.searchInput.value = ''; renderTasks(); }
            if (!dom.composerExtras.hasAttribute('hidden')) {
                dom.composerExtras.setAttribute('hidden', '');
                dom.composerToggle.setAttribute('aria-expanded', 'false');
            }
            if (!dom.focusPanel.hasAttribute('hidden')) toggleFocus();
        }
        if (inField()) return;
        if (e.key === '/')      { e.preventDefault(); dom.searchInput.focus(); }
        else if (e.key.toLowerCase() === 'n') { e.preventDefault(); dom.input.focus(); }
        else if (e.key.toLowerCase() === 't') { e.preventDefault(); toggleTheme(); }
        else if (e.key.toLowerCase() === 'f') { e.preventDefault(); toggleFocus(); }
        else if (e.key === '1') setFilter('all');
        else if (e.key === '2') setFilter('incomplete');
        else if (e.key === '3') setFilter('completed');
    };

    /* ============ 10. Init ============ */
    const init = () => {
        state.tasks = storage.load(STORAGE_KEY, []);
        const savedTheme = storage.load(THEME_KEY, 'dark');
        applyTheme(typeof savedTheme === 'string' ? savedTheme : 'dark');

        renderHeader();
        refreshCategoryDatalist();

        // Wire form
        dom.form.addEventListener('submit', handleAddTask);
        dom.composerToggle.addEventListener('click', toggleComposerExtras);
        dom.prioritySeg.addEventListener('click', handlePrioritySeg);
        dom.searchInput.addEventListener('input', handleSearch);
        dom.sortSelect.addEventListener('change', handleSortChange);
        dom.filterButtons.forEach((b) => b.addEventListener('click', handleFilterClick));
        dom.markAllBtn.addEventListener('click', handleMarkAll);
        dom.clearCompletedBtn.addEventListener('click', handleClearCompleted);
        dom.themeToggle.addEventListener('click', toggleTheme);
        dom.focusBtn.addEventListener('click', toggleFocus);
        dom.focusClose.addEventListener('click', toggleFocus);
        dom.focusStart.addEventListener('click', startFocus);
        dom.focusReset.addEventListener('click', () => stopFocus(true));
        dom.focusLength.addEventListener('change', (e) => setFocusLength(Number(e.target.value)));

        // Command palette
        dom.cmdBtn.addEventListener('click', openPalette);
        dom.palette.querySelector('[data-palette-close]').addEventListener('click', closePalette);
        dom.paletteInput.addEventListener('input', (e) => renderPalette(e.target.value));

        // Task list delegation
        dom.taskList.addEventListener('click', (e) => {
            const a = e.target.closest('[data-action]'); if (!a) return;
            const li = a.closest('.task'); if (!li) return;
            const id = li.dataset.id;
            const action = a.dataset.action;
            if (action === 'toggle')  handleToggle(id);
            if (action === 'delete')  handleDelete(id);
            if (action === 'edit')    startEdit(id);
            if (action === 'save') {
                const inputs = li.querySelectorAll('.task__edit-input');
                saveEdit(id, inputs[0]?.value || '', inputs[1]?.value || '');
            }
            if (action === 'cancel') cancelEdit();
        });
        dom.taskList.addEventListener('dragstart', onDragStart);
        dom.taskList.addEventListener('dragend',   onDragEnd);
        dom.taskList.addEventListener('dragover',  onDragOver);
        dom.taskList.addEventListener('drop',      onDrop);

        document.addEventListener('keydown', handleShortcuts);

        setFocusLength(Number(dom.focusLength.value));
        renderTasks();

        if (state.tasks.length === 0) {
            setTimeout(() => toast('Welcome to Lumen. Press ⌘K for anything, or just start typing.', { type: 'info', duration: 5000 }), 600);
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
