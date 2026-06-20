// ==========================================
// CAFE-LINK JavaScript Code
// ==========================================

// --- App State ---
let state = {
    role: 'user', // 'user' | 'admin'
    username: '게스트',
    currentBranchId: null,
    selectedSeatId: null,
    currentStep: 1, // 1: Seat, 2: Schedule, 3: Completed
    activeFilter: 'all',
    branches: [
        { id: 'hyehwa', name: '혜화 낙산점', desc: '대학생 시험기간 24시간 연장 운영 지점', address: '서울 종로구 대학로 123', totalSeats: 24 },
        { id: 'shinchon', name: '신촌 대학가점', desc: '팀플용 세미나룸과 개인 스터디존 최적화', address: '서울 서대문구 연세로 45', totalSeats: 24 },
        { id: 'gangnam', name: '강남역점', desc: '직장인 업무 및 모바일 오피스 특화 공간', address: '서울 강남구 테헤란로 78', totalSeats: 24 },
        { id: 'korea-univ', name: '더베이크 고려대점', desc: '중앙광장 지하에 위치한 베이커리 브런치와 카공족을 위한 공간', address: '서울 성북구 안암로 145 고려대학교', totalSeats: 24 }
    ],
    seats: {}, // Initialized dynamically
    reservations: [] // Loaded from LocalStorage or empty
};

// --- Mock Seats Initial Generator ---
function initializeMockSeats() {
    const seatTypes = ['plug', 'window', 'quiet', 'standard'];
    const initialSeats = {};

    state.branches.forEach(branch => {
        initialSeats[branch.id] = [];
        for (let i = 1; i <= 24; i++) {
            // Allocate types based on index
            let type = 'standard';
            if (i % 3 === 0) type = 'plug';
            else if (i % 4 === 0) type = 'window';
            else if (i % 5 === 0) type = 'quiet';

            // Randomly set some seats as occupied initially to look realistic
            let status = 'available';
            if (i === 3 || i === 7 || i === 14) status = 'occupied';
            else if (i === 11 || i === 18) status = 'reserved';

            initialSeats[branch.id].push({
                id: `seat-${i}`,
                name: `좌석 ${i}`,
                type: type,
                status: status
            });
        }
    });

    return initialSeats;
}

// --- LocalStorage Integration ---
function loadStateFromStorage() {
    const storedUsername = localStorage.getItem('cafe_username');
    if (storedUsername) {
        state.username = storedUsername;
        document.getElementById('user-display-name').innerText = storedUsername;
    }

    const storedSeats = localStorage.getItem('cafe_seats');
    if (storedSeats) {
        state.seats = JSON.parse(storedSeats);
        
        // Data Migration: Auto seed missing branch seat arrays if new branches are added later
        let hasMigration = false;
        state.branches.forEach(branch => {
            if (!state.seats[branch.id]) {
                state.seats[branch.id] = [];
                for (let i = 1; i <= 24; i++) {
                    let type = 'standard';
                    if (i % 3 === 0) type = 'plug';
                    else if (i % 4 === 0) type = 'window';
                    else if (i % 5 === 0) type = 'quiet';

                    let status = 'available';
                    if (i === 3 || i === 7 || i === 14) status = 'occupied';
                    else if (i === 11 || i === 18) status = 'reserved';

                    state.seats[branch.id].push({
                        id: `seat-${i}`,
                        name: `좌석 ${i}`,
                        type: type,
                        status: status
                    });
                }
                hasMigration = true;
            }
        });
        if (hasMigration) {
            saveSeatsToStorage();
        }
    } else {
        state.seats = initializeMockSeats();
        saveSeatsToStorage();
    }

    const storedReservations = localStorage.getItem('cafe_reservations');
    if (storedReservations) {
        state.reservations = JSON.parse(storedReservations);
    } else {
        state.reservations = [];
        saveReservationsToStorage();
    }
}

function saveSeatsToStorage() {
    localStorage.setItem('cafe_seats', JSON.stringify(state.seats));
}

function saveReservationsToStorage() {
    localStorage.setItem('cafe_reservations', JSON.stringify(state.reservations));
}

// --- Navigation & View Control ---
function navigateTo(sectionId) {
    // Active CSS transitions on sections
    const sections = document.querySelectorAll('.app-section');
    sections.forEach(sec => {
        sec.classList.remove('active');
    });

    const targetSection = document.getElementById(`section-${sectionId}`);
    if (targetSection) {
        targetSection.classList.add('active');
    }

    // Header Links highlight update
    const navLinks = document.querySelectorAll('#desktop-nav .nav-link');
    navLinks.forEach(link => {
        if (link.getAttribute('data-tab') === sectionId) {
            link.classList.add('active');
        } else {
            link.classList.remove('active');
        }
    });

    // Mobile Bottom Tab Navigation highlight update
    const bottomTabs = document.querySelectorAll('.bottom-nav .bottom-tab');
    bottomTabs.forEach(tab => {
        if (tab.getAttribute('data-tab') === sectionId) {
            tab.classList.add('active');
        } else {
            tab.classList.remove('active');
        }
    });

    // Auto toggle to user mode if admin navigates away from admin dashboard
    if (sectionId !== 'admin' && state.role === 'admin') {
        setRole('user', false);
    }

    // Render logic per section load
    if (sectionId === 'home') {
        renderBranches();
    } else if (sectionId === 'mypage') {
        renderMyReservations();
    } else if (sectionId === 'admin') {
        initAdminDashboard();
    }
}

// --- User Profile Username update ---
function showNameChangeModal() {
    const modal = document.getElementById('modal-name-change');
    document.getElementById('input-demo-username').value = state.username;
    modal.classList.add('active');
}

function saveDemoUsername() {
    const newName = document.getElementById('input-demo-username').value.trim();
    if (newName) {
        state.username = newName;
        localStorage.setItem('cafe_username', newName);
        document.getElementById('user-display-name').innerText = newName;
        closeModal('modal-name-change');
        showToast('사용자 이름이 변경되었습니다.', 'success');
        
        // Refresh views that contain username
        if (document.getElementById('section-mypage').classList.contains('active')) {
            renderMyReservations();
        }
    }
}

// --- User Role Selector (User / Admin) ---
function setRole(role, triggerNavigation = true) {
    state.role = role;
    
    const userBtn = document.getElementById('btn-user-mode');
    const adminBtn = document.getElementById('btn-admin-mode');
    const adminNavLink = document.getElementById('nav-admin-link');
    
    if (role === 'admin') {
        userBtn.classList.remove('active');
        adminBtn.classList.add('active');
        adminNavLink.style.display = 'flex';
        
        if (triggerNavigation) {
            showToast('관리자 모드로 전환되었습니다.', 'success');
            navigateTo('admin');
        }
    } else {
        userBtn.classList.add('active');
        adminBtn.classList.remove('active');
        adminNavLink.style.display = 'none';
        
        if (triggerNavigation) {
            showToast('사용자 모드로 전환되었습니다.', 'success');
            navigateTo('home');
        }
    }
}

// --- Toast notification ---
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icon = type === 'success' ? '✅' : '⚠️';
    toast.innerHTML = `<span>${icon}</span> <span>${message}</span>`;
    
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        setTimeout(() => {
            container.removeChild(toast);
        }, 300);
    }, 2800);
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

// ==========================================
// USER MODE LOGIC
// ==========================================

// --- 1. Render Branches on Home page ---
function renderBranches() {
    const listContainer = document.getElementById('branch-list');
    listContainer.innerHTML = '';

    state.branches.forEach(branch => {
        // Calculate remaining seats
        const branchSeats = state.seats[branch.id] || [];
        const availableCount = branchSeats.filter(s => s.status === 'available').length;
        
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <div class="card-title">${branch.name}</div>
            <div class="card-meta">
                <span>📍 ${branch.address}</span>
            </div>
            <p style="font-size: 14px; color: var(--text-muted); margin-bottom: 16px;">${branch.desc}</p>
            <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--border-color); padding-top: 14px;">
                <span class="badge ${availableCount > 5 ? 'badge-primary' : 'badge-accent'}">
                    잔여 좌석 ${availableCount}석 / ${branch.totalSeats}석
                </span>
                <button class="btn btn-outline" style="width: auto; padding: 6px 14px; font-size: 13px;" onclick="startBooking('${branch.id}')">
                    예약하기
                </button>
            </div>
        `;
        listContainer.appendChild(card);
    });
}

// --- 2. Booking Flow Manager ---
function startBooking(branchId) {
    state.currentBranchId = branchId;
    state.selectedSeatId = null;
    state.currentStep = 1;
    state.activeFilter = 'all';

    const branch = state.branches.find(b => b.id === branchId);
    document.getElementById('booking-branch-name').innerText = branch.name;
    document.getElementById('booking-branch-desc').innerText = branch.desc;

    // Reset Date to Today (using Local timezone to avoid timezone offset shifts)
    const dateInput = document.getElementById('booking-date');
    const today = new Date();
    const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000);
    const formattedDate = localToday.toISOString().split('T')[0];
    dateInput.value = formattedDate;
    dateInput.min = formattedDate;

    updateBookingProgress();
    renderBookingSeats();
    updateReservationSummary();
    navigateTo('booking');
}

function updateBookingProgress() {
    const step1 = document.getElementById('step-1');
    const step2 = document.getElementById('step-2');
    const step3 = document.getElementById('step-3');
    const indicator = document.getElementById('progress-indicator');
    const nextBtn = document.getElementById('btn-next-step');
    const prevBtn = document.getElementById('btn-prev-step');

    // Section views switch
    const seatSec = document.getElementById('booking-step-seats');
    const scheduleSec = document.getElementById('booking-step-schedule');

    if (state.currentStep === 1) {
        step1.className = 'step-item active';
        step2.className = 'step-item';
        step3.className = 'step-item';
        indicator.style.width = '0%';

        seatSec.style.display = 'block';
        scheduleSec.style.display = 'none';

        prevBtn.style.display = 'none';
        nextBtn.innerText = '다음 단계로';
        nextBtn.disabled = !state.selectedSeatId;
    } else if (state.currentStep === 2) {
        step1.className = 'step-item completed';
        step2.className = 'step-item active';
        step3.className = 'step-item';
        indicator.style.width = '50%';

        seatSec.style.display = 'none';
        scheduleSec.style.display = 'block';

        prevBtn.style.display = 'block';
        nextBtn.innerText = '예약 확정하기';
        nextBtn.disabled = false;
    }
}

function handleNextStep() {
    if (state.currentStep === 1) {
        if (!state.selectedSeatId) {
            showToast('예약할 좌석을 먼저 선택해 주세요.', 'error');
            return;
        }
        state.currentStep = 2;
        updateBookingProgress();
        updateReservationSummary();
    } else if (state.currentStep === 2) {
        confirmBooking();
    }
}

function handlePrevStep() {
    if (state.currentStep === 2) {
        state.currentStep = 1;
        updateBookingProgress();
        updateReservationSummary();
    }
}

// --- 3. Render Booking Seat Map ---
function renderBookingSeats() {
    const grid = document.getElementById('booking-seat-grid');
    grid.innerHTML = '';

    const branchSeats = state.seats[state.currentBranchId] || [];
    let visibleSeatsCount = 0;

    branchSeats.forEach(seat => {
        const item = document.createElement('button');
        
        // Seat visual markers
        let typeBadge = '';
        if (seat.type === 'plug') typeBadge = '⚡';
        else if (seat.type === 'window') typeBadge = '🪟';
        else if (seat.type === 'quiet') typeBadge = '🤫';

        item.className = `seat-item ${seat.status}`;
        if (state.selectedSeatId === seat.id) {
            item.className += ' selected';
        }

        item.innerHTML = `
            <span class="seat-num-label">${seat.name.replace('좌석 ', '')}</span>
            <span style="font-size: 11px; margin-top: 4px;">${typeBadge}</span>
        `;

        // Apply visual filter
        let isFilteredOut = false;
        if (state.activeFilter !== 'all' && seat.type !== state.activeFilter) {
            isFilteredOut = true;
            item.classList.add('filtered-out');
        }

        if (!isFilteredOut) {
            visibleSeatsCount++;
        }

        // Selection event listener
        if (seat.status === 'available' && !isFilteredOut) {
            item.onclick = () => selectSeat(seat.id);
        }

        grid.appendChild(item);
    });

    // Update statistics display
    const totalCount = branchSeats.length;
    const availableCount = branchSeats.filter(s => s.status === 'available').length;
    document.getElementById('seat-status-summary').innerText = `공석 ${availableCount}석 / 전체 ${totalCount}석`;
}

function selectSeat(seatId) {
    if (state.selectedSeatId === seatId) {
        state.selectedSeatId = null; // Toggle off
    } else {
        state.selectedSeatId = seatId;
    }
    
    renderBookingSeats();
    updateReservationSummary();
    
    // Enable/Disable next step button
    document.getElementById('btn-next-step').disabled = !state.selectedSeatId;
}

function applyFilter(filterName) {
    state.activeFilter = filterName;
    
    // Update active filter button styling
    const filterButtons = document.querySelectorAll('#filter-container .filter-btn');
    filterButtons.forEach(btn => {
        const isTarget = btn.getAttribute('onclick').includes(`'${filterName}'`);
        if (isTarget) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    renderBookingSeats();
}

function updateReservationSummary() {
    const branch = state.branches.find(b => b.id === state.currentBranchId);
    const branchSeats = state.seats[state.currentBranchId] || [];
    const seat = branchSeats.find(s => s.id === state.selectedSeatId);

    // Date/Time fields values
    const bookingDate = document.getElementById('booking-date').value;
    const startTime = document.getElementById('booking-start-time').value;
    const duration = document.getElementById('booking-duration').value;

    document.getElementById('summary-branch').innerText = branch ? branch.name : '-';
    
    let seatText = '-';
    if (seat) {
        let typeStr = '';
        if (seat.type === 'plug') typeStr = ' (콘센트)';
        else if (seat.type === 'window') typeStr = ' (창가)';
        else if (seat.type === 'quiet') typeStr = ' (조용함)';
        seatText = `${seat.name}${typeStr}`;
    }
    document.getElementById('summary-seat').innerText = seatText;
    document.getElementById('summary-date').innerText = bookingDate || '-';
    document.getElementById('summary-time').innerText = bookingDate ? `${startTime} ~ (${duration}시간)` : '-';
}

// Bind live update changes for summary
document.getElementById('booking-date').addEventListener('change', updateReservationSummary);
document.getElementById('booking-start-time').addEventListener('change', updateReservationSummary);
document.getElementById('booking-duration').addEventListener('change', updateReservationSummary);

// --- 4. Booking Completion Logic ---
function confirmBooking() {
    const branch = state.branches.find(b => b.id === state.currentBranchId);
    const seat = state.seats[state.currentBranchId].find(s => s.id === state.selectedSeatId);
    const bookingDate = document.getElementById('booking-date').value;
    const startTime = document.getElementById('booking-start-time').value;
    const duration = document.getElementById('booking-duration').value;

    if (!branch || !seat || !bookingDate) {
        showToast('필수 예약 정보가 누락되었습니다.', 'error');
        return;
    }

    // 4-digit unique code generator
    const generateCode = () => {
        let code = '';
        for (let i = 0; i < 4; i++) {
            code += Math.floor(Math.random() * 10);
        }
        return code;
    };
    const ticketCode = generateCode();

    // Create reservation record
    const newReservation = {
        id: ticketCode,
        branchId: branch.id,
        branchName: branch.name,
        seatId: seat.id,
        seatName: seat.name,
        date: bookingDate,
        startTime: startTime,
        duration: parseInt(duration),
        username: state.username,
        status: 'reserved' // 'reserved' | 'checked-in' | 'cancelled'
    };

    // Save Reservation & Change Seat State to Reserved
    state.reservations.unshift(newReservation); // Add to beginning
    seat.status = 'reserved';

    saveSeatsToStorage();
    saveReservationsToStorage();

    // Reset Booking States for safety
    state.selectedSeatId = null;
    state.currentStep = 1;

    // Show Confirmation Modal
    document.getElementById('ticket-number-display').innerText = ticketCode;
    document.getElementById('ticket-branch-display').innerText = branch.name;
    document.getElementById('ticket-seat-display').innerText = `${seat.name} [${getSeatTypeLabel(seat.type)}]`;
    document.getElementById('ticket-datetime-display').innerText = `${bookingDate} ${startTime} (${duration}시간)`;
    
    document.getElementById('modal-booking-confirm').classList.add('active');
    showToast('예약이 정상 등록되었습니다.', 'success');
}

function getSeatTypeLabel(type) {
    switch (type) {
        case 'plug': return '⚡ 콘센트';
        case 'window': return '🪟 창가';
        case 'quiet': return '🤫 조용함';
        default: return '일반';
    }
}

// --- 5. My Reservations View ---
function renderMyReservations() {
    const container = document.getElementById('mypage-reservation-list');
    container.innerHTML = '';

    // Filter user's own reservations
    const userReservations = state.reservations.filter(r => r.username === state.username);

    if (userReservations.length === 0) {
        container.innerHTML = `
            <div class="card" style="text-align: center; padding: 48px 0; color: var(--text-muted);">
                등록된 예약 내역이 없습니다.<br>
                지점 선택 후 좌석 예약을 완료해 보세요.
            </div>
        `;
        return;
    }

    userReservations.forEach(res => {
        const card = document.createElement('div');
        let statusBadge = '';
        let buttonActionHtml = '';

        if (res.status === 'reserved') {
            statusBadge = '<span class="badge badge-primary">예약 확정</span>';
            buttonActionHtml = `
                <div style="display: flex; gap: 8px; margin-top: 16px;">
                    <button class="btn btn-outline" style="flex: 1;" onclick="goToCheckInWithCode('${res.id}')">이용 체크인</button>
                    <button class="btn btn-danger" style="flex: 1;" onclick="cancelBooking('${res.id}')">예약 취소</button>
                </div>
            `;
        } else if (res.status === 'checked-in') {
            statusBadge = '<span class="badge badge-outline" style="color: var(--primary); border-color: var(--primary);">이용 중</span>';
            buttonActionHtml = `
                <div style="margin-top: 16px;">
                    <button class="btn btn-outline" disabled style="width: 100%;">체크인 완료됨</button>
                </div>
            `;
        } else if (res.status === 'cancelled') {
            statusBadge = '<span class="badge badge-outline">취소됨</span>';
            buttonActionHtml = '';
        }

        card.className = `card reservation-card ${res.status === 'checked-in' ? 'checked-in' : ''}`;
        card.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 12px;">
                <div>
                    <h3 style="font-size: 16px; font-weight: 700;">${res.branchName}</h3>
                    <p style="font-size: 13px; color: var(--text-muted); margin-top: 2px;">📍 좌석: ${res.seatName}</p>
                </div>
                ${statusBadge}
            </div>
            
            <div style="background-color: var(--bg-color); border: 1px solid var(--border-color); border-radius: var(--border-radius-sm); padding: 12px; font-size: 13px; margin: 12px 0;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                    <span style="color: var(--text-muted);">이용 일정:</span>
                    <strong>${res.date} ${res.startTime} (${res.duration}시간)</strong>
                </div>
                <div style="display: flex; justify-content: space-between;">
                    <span style="color: var(--text-muted);">체크인 코드:</span>
                    <strong style="color: var(--primary-dark); letter-spacing: 1px; font-family: 'Outfit';">${res.id}</strong>
                </div>
            </div>
            ${buttonActionHtml}
        `;
        container.appendChild(card);
    });
}

function cancelBooking(ticketCode) {
    if (!confirm('정말로 이 예약을 취소하시겠습니까?')) return;

    const res = state.reservations.find(r => r.id === ticketCode);
    if (res) {
        res.status = 'cancelled';

        // Free up the seat status to available
        const branchSeats = state.seats[res.branchId] || [];
        const seat = branchSeats.find(s => s.id === res.seatId);
        if (seat) {
            seat.status = 'available';
        }

        saveSeatsToStorage();
        saveReservationsToStorage();
        
        showToast('예약이 취소되었습니다.', 'success');
        renderMyReservations();
    }
}

function goToCheckInWithCode(ticketCode) {
    navigateTo('checkin');
    
    // Auto-fill checkout fields
    for (let i = 0; i < 4; i++) {
        document.getElementById(`code-${i + 1}`).value = ticketCode.charAt(i);
    }
}

// --- 6. Check-In Simulation ---
function focusNextInput(el, nextId) {
    if (el.value.length === el.maxLength) {
        document.getElementById(nextId).focus();
    }
}

function handleCheckinKeyDown(event, prevId) {
    if (event.key === 'Backspace' && event.target.value === '' && prevId) {
        document.getElementById(prevId).focus();
    }
}

function handleCodeComplete() {
    const input1 = document.getElementById('code-1').value;
    const input2 = document.getElementById('code-2').value;
    const input3 = document.getElementById('code-3').value;
    const input4 = document.getElementById('code-4').value;
    
    if (input1 && input2 && input3 && input4) {
        simulateCheckIn();
    }
}

function simulateCheckIn() {
    const code = [
        document.getElementById('code-1').value,
        document.getElementById('code-2').value,
        document.getElementById('code-3').value,
        document.getElementById('code-4').value
    ].join('');

    if (code.length < 4) {
        showToast('4자리 체크인 코드를 입력해 주세요.', 'error');
        return;
    }

    // Find active reservation
    const res = state.reservations.find(r => r.id === code && r.username === state.username);
    
    if (!res) {
        showToast('입력하신 코드에 해당하는 예약을 찾을 수 없습니다.', 'error');
        return;
    }

    if (res.status === 'cancelled') {
        showToast('이미 취소된 예약 정보입니다.', 'error');
        return;
    }

    if (res.status === 'checked-in') {
        showToast('이미 체크인이 완료되어 이용 중인 좌석입니다.', 'error');
        return;
    }

    // Update reservation state & Set seat status as Occupied
    res.status = 'checked-in';
    const branchSeats = state.seats[res.branchId] || [];
    const seat = branchSeats.find(s => s.id === res.seatId);
    if (seat) {
        seat.status = 'occupied';
    }

    saveSeatsToStorage();
    saveReservationsToStorage();

    showToast('체크인이 완료되었습니다. 즐거운 시간 되세요!', 'success');
    
    // Clear Input values
    for (let i = 1; i <= 4; i++) {
        document.getElementById(`code-${i}`).value = '';
    }

    navigateTo('mypage');
}


// ==========================================
// ADMIN MODE LOGIC
// ==========================================

function initAdminDashboard() {
    // Fill Branch Dropdown selector
    const select = document.getElementById('admin-branch-select');
    select.innerHTML = '';
    state.branches.forEach(b => {
        const option = document.createElement('option');
        option.value = b.id;
        option.innerText = b.name;
        select.appendChild(option);
    });

    // Populate dashboard statistics counters
    calculateAdminStats();
    
    // Render seats list & reservation list
    loadAdminSeats();
    renderAdminReservationList();
}

function calculateAdminStats() {
    let total = 0;
    let available = 0;
    let reserved = 0;
    let occupied = 0;

    Object.keys(state.seats).forEach(branchId => {
        const branchSeats = state.seats[branchId];
        branchSeats.forEach(s => {
            total++;
            if (s.status === 'available') available++;
            else if (s.status === 'reserved') reserved++;
            else if (s.status === 'occupied') occupied++;
        });
    });

    document.getElementById('admin-stat-total').innerText = total;
    document.getElementById('admin-stat-available').innerText = available;
    document.getElementById('admin-stat-reserved').innerText = reserved;
    document.getElementById('admin-stat-occupied').innerText = occupied;
}

function loadAdminSeats() {
    const branchId = document.getElementById('admin-branch-select').value;
    const grid = document.getElementById('admin-seat-grid');
    grid.innerHTML = '';

    const branchSeats = state.seats[branchId] || [];

    branchSeats.forEach(seat => {
        const container = document.createElement('div');
        container.className = `seat-item ${seat.status}`;
        container.style.height = 'auto';
        container.style.aspectRatio = 'auto';
        container.style.padding = '12px 6px';

        // Select Options control to force status
        const select = document.createElement('select');
        select.className = 'status-select';
        select.style.marginTop = '6px';
        select.style.width = '85%';
        select.innerHTML = `
            <option value="available" ${seat.status === 'available' ? 'selected' : ''}>공석</option>
            <option value="reserved" ${seat.status === 'reserved' ? 'selected' : ''}>예약됨</option>
            <option value="occupied" ${seat.status === 'occupied' ? 'selected' : ''}>사용중</option>
        `;

        select.onchange = (e) => handleAdminSeatStatusChange(branchId, seat.id, e.target.value);

        container.innerHTML = `<span class="seat-num-label">${seat.name.replace('좌석 ', '')}</span>`;
        container.appendChild(select);
        grid.appendChild(container);
    });
}

function handleAdminSeatStatusChange(branchId, seatId, newStatus) {
    const branchSeats = state.seats[branchId] || [];
    const seat = branchSeats.find(s => s.id === seatId);

    if (seat) {
        const oldStatus = seat.status;
        seat.status = newStatus;
        
        // If changed to available, search and cancel linked reservations
        if (newStatus === 'available' && (oldStatus === 'reserved' || oldStatus === 'occupied')) {
            const linkedRes = state.reservations.find(r => r.branchId === branchId && r.seatId === seatId && r.status !== 'cancelled');
            if (linkedRes) {
                linkedRes.status = 'cancelled';
                saveReservationsToStorage();
                renderAdminReservationList();
            }
        }

        saveSeatsToStorage();
        calculateAdminStats();
        loadAdminSeats();
        showToast('좌석 상태가 즉각 업데이트되었습니다.', 'success');
    }
}

function renderAdminReservationList() {
    const list = document.getElementById('admin-reservation-list');
    list.innerHTML = '';

    // Active reservation records (except completely cancelled)
    const activeRes = state.reservations.filter(r => r.status !== 'cancelled');

    if (activeRes.length === 0) {
        list.innerHTML = `<div style="text-align: center; color: var(--text-muted); font-size: 13px; padding: 24px 0;">활성화된 예약 내역이 없습니다.</div>`;
        return;
    }

    activeRes.forEach(res => {
        const item = document.createElement('div');
        item.style.backgroundColor = 'var(--bg-color)';
        item.style.border = '1px solid var(--border-color)';
        item.style.borderRadius = 'var(--border-radius-sm)';
        item.style.padding = '12px';
        item.style.fontSize = '12px';
        item.style.display = 'flex';
        item.style.flexDirection = 'column';
        item.style.gap = '4px';

        const statusLabel = res.status === 'checked-in' ? '<span style="color: var(--primary); font-weight:600;">[이용중]</span>' : '<span style="color: var(--accent); font-weight:600;">[예약]</span>';

        item.innerHTML = `
            <div style="display:flex; justify-content:space-between; font-weight: 600;">
                <span>${res.branchName} (${res.seatName})</span>
                <span>Code: ${res.id}</span>
            </div>
            <div style="color: var(--text-muted);">
                예약자: ${res.username} ${statusLabel}<br>
                일정: ${res.date} / ${res.startTime} (${res.duration}H)
            </div>
            <button class="btn btn-danger" style="padding: 4px 8px; font-size: 11px; margin-top: 8px; width: auto; align-self: flex-end;" onclick="forceCancelReservationByAdmin('${res.id}')">
                강제 취소
            </button>
        `;
        list.appendChild(item);
    });
}

function forceCancelReservationByAdmin(ticketCode) {
    if (!confirm(`[관리자 권한] 예약 코드 [${ticketCode}]를 강제로 취소하시겠습니까?`)) return;

    const res = state.reservations.find(r => r.id === ticketCode);
    if (res) {
        res.status = 'cancelled';

        // Revert seat state
        const branchSeats = state.seats[res.branchId] || [];
        const seat = branchSeats.find(s => s.id === res.seatId);
        if (seat) {
            seat.status = 'available';
        }

        saveSeatsToStorage();
        saveReservationsToStorage();
        
        showToast('예약이 강제 취소 조치되었습니다.', 'success');
        
        // Refresh admin dash views
        calculateAdminStats();
        loadAdminSeats();
        renderAdminReservationList();
    }
}


// ==========================================
// LIFECYCLE AND EVENTS INITIAL SETUP
// ==========================================

window.addEventListener('DOMContentLoaded', () => {
    // Load storage datasets
    loadStateFromStorage();

    // Default route section render
    navigateTo('home');
});
