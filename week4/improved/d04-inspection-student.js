(() => {
  'use strict';

  const viewer = window.InspectionViewer;
  if (!viewer) return;

  const { canvas, controls, hidden, model } = viewer;
  const state = controls.state;
  const tasks = model.tasks;
  const ui = document.querySelector('#student-ui');
  const visited = new Set();
  let activeIndex = -1;
  let orthographic = null;
  let signView = null;
  let locationYaw = 0;

  function button(label, handler, parent = ui) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'btn';
    element.textContent = label;
    element.addEventListener('click', handler);
    parent.append(element);
    return element;
  }

  const status = document.querySelector('#inspection-status');
  const guide = document.querySelector('#comparison-guide');
  const hiddenToggle = document.querySelector('#show-context');
  const complete = document.querySelector('#complete-task');
  const locationControls = document.querySelector('#location-controls');
  const locationMode = document.querySelector('#location-mode');
  const marker = document.querySelector('#location-marker');
  const turnLeft = document.querySelector('#turn-left');
  const turnRight = document.querySelector('#turn-right');
  const points = tasks.map((task, index) => button(task.id + ' ' + task.name, () => select(index)));
  document.querySelector('#next-task').addEventListener('click', () => select(Math.min(activeIndex + 1, tasks.length - 1)));
  document.querySelector('#previous-task').addEventListener('click', () => select(Math.max(activeIndex - 1, 0)));

  function updateStatus() {
    const task = tasks[activeIndex];
    const viewName = signView === 'location' ? ' · 위치' : signView === 'detail' ? ' · 명판' : '';
    status.textContent = (task ? task.id + ' ' + task.name : '전체 보기') + viewName + ' · 확인 ' + visited.size + '/' + tasks.length;
    complete.disabled = !task || visited.has(task.id);
    hiddenToggle.disabled = !orthographic;
    hiddenToggle.textContent = hidden.size ? '주변 구조 복원' : '비교 대상만 표시';
    guide.hidden = !orthographic;
    locationControls.hidden = !task || Boolean(task.members);
    locationMode.textContent = signView === 'location' ? '명판 읽기' : '위치 보기';
    turnLeft.disabled = turnRight.disabled = signView !== 'location';
    marker.hidden = signView !== 'location';
    if (!marker.hidden) marker.textContent = task.id + ' ▾';
    points.forEach((point, index) => {
      point.setAttribute('aria-pressed', String(index === activeIndex));
      point.classList.toggle('is-complete', visited.has(tasks[index].id));
    });
  }

  function isolate(task) {
    const group = model.boxes.find(part => part.id === task.members[0]).group;
    for (const part of [...model.boxes, ...model.signs]) {
      if (part.group !== group) hidden.add(part.id);
    }
  }

  function fitSignView() {
    const task = tasks[activeIndex];
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight) || 1;
    state.target = [...task.position];
    state.fov = 45;
    if (signView === 'location') {
      const halfYaw = (task.yaw + locationYaw) / 2;
      const halfPitch = -0.17;
      state.distance = Math.max(22, 14 / aspect);
      state.rotation = [
        Math.cos(halfYaw) * Math.sin(halfPitch),
        Math.sin(halfYaw) * Math.cos(halfPitch),
        -Math.sin(halfYaw) * Math.sin(halfPitch),
        Math.cos(halfYaw) * Math.cos(halfPitch),
      ];
    } else {
      const [width, height] = task.size;
      const halfExtent = Math.max(width / aspect, height) / 2;
      state.distance = Math.max(.23, halfExtent / Math.tan(Math.PI / 8) * 1.85);
      state.rotation = [0, Math.sin(task.yaw / 2), 0, Math.cos(task.yaw / 2)];
    }
  }

  locationMode.addEventListener('click', () => {
    signView = signView === 'location' ? 'detail' : 'location';
    state.actions++;
    updateStatus();
  });

  for (const [control, step] of [[turnLeft, -1], [turnRight, 1]]) {
    control.addEventListener('click', () => {
      locationYaw = (locationYaw + step * Math.PI / 6) % (2 * Math.PI);
      state.actions++;
    });
  }

  function select(index) {
    const task = tasks[index];
    activeIndex = index;
    orthographic = null;
    signView = null;
    locationYaw = Math.PI / 6;
    hidden.clear();
    state.target = [...task.position];
    state.fov = 45;
    if (task.members) {
      const sideView = task.id === 'O2';
      state.distance = 12;
      state.rotation = sideView ? [0, Math.SQRT1_2, 0, Math.SQRT1_2] : [0, 0, 0, 1];
      orthographic = {
        target: [...task.position],
        eye: task.position.map((value, axis) => value - task.viewDirection[axis] * 12),
        up: [0, 1, 0],
        orthographic: true,
      };
      guide.textContent = sideView ? '오른쪽 직교 · 가로 −Z · 세로 Y · 격자 1m' : '전면 직교 · 가로 X · 세로 Y · 격자 1m';
      isolate(task);
    } else {
      signView = 'detail';
      fitSignView();
    }
    state.actions++;
    updateStatus();
  }

  complete.addEventListener('click', () => {
    visited.add(tasks[activeIndex].id);
    state.actions++;
    updateStatus();
  });

  hiddenToggle.addEventListener('click', () => {
    if (hidden.size) hidden.clear();
    else isolate(tasks[activeIndex]);
    state.actions++;
    updateStatus();
  });

  function leaveComparison() {
    orthographic = null;
    signView = null;
    hidden.clear();
    updateStatus();
  }

  function home() {
    activeIndex = -1;
    leaveComparison();
  }

  document.querySelector('#home').addEventListener('click', home);
  document.querySelector('#measure').addEventListener('click', () => {
    controls.home();
    visited.clear();
    home();
  });
  for (const event of ['pointerdown', 'wheel']) {
    canvas.addEventListener(event, leaveComparison);
  }
  canvas.addEventListener('keydown', event => {
    if (event.key === 'Home') home();
    else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '-'].includes(event.key)) leaveComparison();
  });

  viewer.render = () => {
    if (!orthographic) {
      if (signView) fitSignView();
      viewer.drawView(controls.camera());
      return;
    }
    orthographic.halfHeight = Math.max(3, 3 * canvas.height / canvas.width);
    const pixelsPerMeter = canvas.clientHeight / (2 * orthographic.halfHeight);
    guide.style.setProperty('--grid-step', pixelsPerMeter + 'px');
    viewer.drawView(orthographic);
  };

  updateStatus();
})();
