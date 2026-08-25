/**
 * 모바일/터치 디바이스용 가상 터치 컨트롤러 모듈 (TouchControls)
 * - 좌하단: 좌/우 방향키 버튼
 * - 우하단: 점프(2단 점프 지원) 버튼
 * - 멀티터치 및 포인터 이벤트 완벽 지원
 * - 터치 환경 자동 감지 (데스크톱에서는 숨김, 모바일/에뮬레이션 시 표시)
 */
export class TouchControls {
  /**
   * @param {import('./input.js').Input} input
   */
  constructor(input) {
    this.input = input;
    this.container = document.getElementById('touch-controls');
    this.btnLeft = document.getElementById('touch-btn-left');
    this.btnRight = document.getElementById('touch-btn-right');
    this.btnJump = document.getElementById('touch-btn-jump');

    this.activePointers = new Map(); // pointerId -> action string ('left', 'right', 'jump')
    this.isTouchDevice = this.detectTouchDevice();

    this.init();
  }

  /**
   * 터치 지원 디바이스 여부 감지
   * @returns {boolean}
   */
  detectTouchDevice() {
    return (
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches
    );
  }

  /**
   * 터치 컨트롤 초기화 및 이벤트 리스너 바인딩
   */
  init() {
    if (!this.container) {
      this.createDOM();
    }

    // 터치 디바이스인 경우 UI 즉시 노출
    if (this.isTouchDevice) {
      this.show();
    } else {
      this.hide();
    }

    // 첫 터치 발생 시 동적으로 컨트롤 활성화 (하이브리드 디바이스 또는 개발자도구 모바일 전환 대응)
    window.addEventListener(
      'touchstart',
      () => {
        if (!this.isTouchDevice) {
          this.isTouchDevice = true;
          this.show();
        }
      },
      { once: true, passive: true }
    );

    this.bindEvents();
  }

  /**
   * DOM 요소가 없을 경우 동적 생성
   */
  createDOM() {
    this.container = document.createElement('div');
    this.container.id = 'touch-controls';
    this.container.className = 'touch-controls-container';
    this.container.innerHTML = `
      <div class="touch-group touch-dir-group">
        <button type="button" id="touch-btn-left" class="touch-btn touch-btn-dir" aria-label="왼쪽 이동">
          <svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor">
            <path d="M15.41 16.59L10.83 12l4.58-4.59L14 6l-6 6 6 6 1.41-1.41z"/>
          </svg>
        </button>
        <button type="button" id="touch-btn-right" class="touch-btn touch-btn-dir" aria-label="오른쪽 이동">
          <svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor">
            <path d="M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6-1.41-1.41z"/>
          </svg>
        </button>
      </div>
      <div class="touch-group touch-action-group">
        <button type="button" id="touch-btn-jump" class="touch-btn touch-btn-jump" aria-label="점프">
          <div class="jump-btn-inner">
            <span class="jump-icon">▲</span>
            <span class="jump-text">JUMP</span>
          </div>
        </button>
      </div>
    `;

    document.body.appendChild(this.container);
    this.btnLeft = document.getElementById('touch-btn-left');
    this.btnRight = document.getElementById('touch-btn-right');
    this.btnJump = document.getElementById('touch-btn-jump');
  }

  /**
   * 포인터 및 터치 이벤트 바인딩 (멀티터치 안전 처리)
   */
  bindEvents() {
    if (this.btnLeft) {
      this.attachButtonListener(this.btnLeft, 'left');
    }
    if (this.btnRight) {
      this.attachButtonListener(this.btnRight, 'right');
    }
    if (this.btnJump) {
      this.attachButtonListener(this.btnJump, 'jump');
    }

    // 화면 밖으로 포인터가 나가거나 취소되었을 때 안전하게 입력 초기화
    window.addEventListener('pointerup', () => this.handleGlobalPointerRelease());
    window.addEventListener('pointercancel', () => this.handleGlobalPointerRelease());
    window.addEventListener('blur', () => this.resetAllInputs());
  }

  /**
   * 개별 버튼에 포인터 이벤트 바인딩 (Pointer Event API로 마우스/터치 통합 지원)
   * @param {HTMLElement} btnElement 
   * @param {'left'|'right'|'jump'} action 
   */
  attachButtonListener(btnElement, action) {
    const handlePress = (e) => {
      e.preventDefault();
      e.stopPropagation();

      try {
        if (e.pointerId !== undefined && btnElement.setPointerCapture) {
          btnElement.setPointerCapture(e.pointerId);
        }
      } catch (err) {
        // pointer capture 지원하지 않는 환경 무시
      }

      const pId = e.pointerId !== undefined ? e.pointerId : `touch_${action}`;
      this.activePointers.set(pId, action);
      this.setInputAction(action, true);
      btnElement.classList.add('active');

      // 가벼운 미세 햅틱 피드백 (모바일 지원 기기 한정)
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(8); } catch (_) {}
      }
    };

    const handleRelease = (e) => {
      e.preventDefault();
      e.stopPropagation();

      try {
        if (e.pointerId !== undefined && btnElement.hasPointerCapture && btnElement.hasPointerCapture(e.pointerId)) {
          btnElement.releasePointerCapture(e.pointerId);
        }
      } catch (err) {}

      const pId = e.pointerId !== undefined ? e.pointerId : `touch_${action}`;
      this.activePointers.delete(pId);
      this.setInputAction(action, false);
      btnElement.classList.remove('active');
    };

    btnElement.addEventListener('pointerdown', handlePress, { passive: false });
    btnElement.addEventListener('pointerup', handleRelease, { passive: false });
    btnElement.addEventListener('pointercancel', handleRelease, { passive: false });
    btnElement.addEventListener('pointerleave', handleRelease, { passive: false });

    // iOS/구형 터치 fallback
    btnElement.addEventListener('touchstart', handlePress, { passive: false });
    btnElement.addEventListener('touchend', handleRelease, { passive: false });
    btnElement.addEventListener('touchcancel', handleRelease, { passive: false });
    
    // 우클릭/컨텍스트 메뉴 방지
    btnElement.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /**
   * input.js의 물리 키 및 1회성 트리거 상태 동기화
   * @param {'left'|'right'|'jump'} action 
   * @param {boolean} isPressed 
   */
  setInputAction(action, isPressed) {
    if (!this.input) return;

    switch (action) {
      case 'left':
        this.input.keys.left = isPressed;
        break;

      case 'right':
        this.input.keys.right = isPressed;
        break;

      case 'jump':
        this.input.keys.jump = isPressed;
        if (isPressed) {
          if (!this.input.physicalPressed.jump) {
            this.input.triggers.jump = true; // 점프 1회성 트리거 발동
            this.input.physicalPressed.jump = true;
          }
        } else {
          this.input.physicalPressed.jump = false;
        }
        break;

      default:
        break;
    }
  }

  /**
   * 전역 포인터 해제 처리 (버튼 밖에서 손을 떼었을 때 키 고착 현상 방지)
   */
  handleGlobalPointerRelease() {
    if (this.activePointers.size === 0) {
      this.resetAllInputs();
    }
  }

  /**
   * 모든 터치 입력 강제 초기화
   */
  resetAllInputs() {
    this.activePointers.clear();
    if (this.input) {
      this.input.keys.left = false;
      this.input.keys.right = false;
      this.input.keys.jump = false;
      this.input.physicalPressed.jump = false;
    }
    if (this.btnLeft) this.btnLeft.classList.remove('active');
    if (this.btnRight) this.btnRight.classList.remove('active');
    if (this.btnJump) this.btnJump.classList.remove('active');
  }

  /**
   * 터치 컨트롤 UI 표시
   */
  show() {
    if (this.container) {
      this.container.classList.add('visible');
      this.container.style.display = 'flex';
    }
  }

  /**
   * 터치 컨트롤 UI 숨김
   */
  hide() {
    if (this.container) {
      this.container.classList.remove('visible');
      this.container.style.display = 'none';
    }
  }

  /**
   * 터치 컨트롤 수동 토글 (테스트 및 사용자 설정 지원)
   */
  toggle() {
    if (this.container && this.container.classList.contains('visible')) {
      this.hide();
    } else {
      this.show();
    }
  }

  /**
   * 리소스 정리
   */
  dispose() {
    this.resetAllInputs();
    if (this.container && this.container.parentElement) {
      this.container.parentElement.removeChild(this.container);
    }
  }
}

/**
 * 헬퍼 함수: 터치 컨트롤 생성 및 바인딩
 * @param {import('./input.js').Input} input 
 * @returns {TouchControls}
 */
export function createTouchControls(input) {
  return new TouchControls(input);
}
