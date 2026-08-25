/**
 * 3단계: 키보드 입력 관리 모듈 (InputController)
 * 키보드 이벤트(keydown, keyup)를 리스닝하여 지속 키 상태와 1회성 트리거(점프 등)를 관리합니다.
 */
export class Input {
  constructor() {
    this.keys = {
      left: false,
      right: false,
      jump: false,
      down: false,
      run: false
    };

    // 1회성 트리거 상태 (한 번 탭할 때 1회만 true 전달)
    this.triggers = {
      jump: false
    };

    // 키가 현재 물리적으로 눌려있는지 여부 (반복 keydown 방지)
    this.physicalPressed = {
      jump: false
    };

    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  onKeyDown(event) {
    if (event.repeat) return; // OS 차원의 키 반복 이벤트 무시
    this.handleKey(event.code, true);
  }

  onKeyUp(event) {
    this.handleKey(event.code, false);
  }

  handleKey(code, isPressed) {
    switch (code) {
      // 좌측 이동: A 키 또는 왼쪽 화살표
      case 'KeyA':
      case 'ArrowLeft':
        this.keys.left = isPressed;
        break;

      // 우측 이동: D 키 또는 오른쪽 화살표
      case 'KeyD':
      case 'ArrowRight':
        this.keys.right = isPressed;
        break;

      // 점프: Space, W, 위쪽 화살표
      case 'Space':
      case 'KeyW':
      case 'ArrowUp':
        this.keys.jump = isPressed;
        if (isPressed) {
          if (!this.physicalPressed.jump) {
            this.triggers.jump = true; // 점프 1회성 트리거 발동
            this.physicalPressed.jump = true;
          }
        } else {
          this.physicalPressed.jump = false;
        }
        break;

      // 아래/웅크리기
      case 'KeyS':
      case 'ArrowDown':
        this.keys.down = isPressed;
        break;

      // 대시/달리기 (Shift)
      case 'ShiftLeft':
      case 'ShiftRight':
        this.keys.run = isPressed;
        break;

      default:
        break;
    }
  }

  /**
   * 수평 입력 축 값 반환 (-1: 왼쪽, 0: 중립, 1: 오른쪽)
   * @returns {number}
   */
  getHorizontalAxis() {
    let axis = 0;
    if (this.keys.left) axis -= 1;
    if (this.keys.right) axis += 1;
    return axis;
  }

  /**
   * 점프 트리거 확인 및 소비 (점프 키를 뗐다가 다시 눌렀을 때만 1회 true 반환)
   * @returns {boolean}
   */
  consumeJumpTrigger() {
    if (this.triggers.jump) {
      this.triggers.jump = false;
      return true;
    }
    return false;
  }

  /**
   * 입력 리스너 정리
   */
  dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }
}
