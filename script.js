  /**
   * ============================================================
   *  FARM FRIENDS – script.js
   *  Custom drag-and-drop engine (mouse + touch)
   *  No frameworks · No HTML5 DnD API
   * ============================================================
   */

  // ─────────────────────────────────────────────
  //  STATE
  // ─────────────────────────────────────────────
  const state = {
    dragging:     null,     // { item, clone, startX, startY, originRect }
    score:        0,
    correctCount: 0,
    total:        10,        // number of dropzones
  };

  // ─────────────────────────────────────────────
  //  DOM REFERENCES
  // ─────────────────────────────────────────────
  const optionsTray      = document.getElementById('options-tray');
  const scoreDisplay     = document.getElementById('score-display');
  const correctDisplay   = document.getElementById('correct-display');
  const resetBtn         = document.getElementById('reset-btn');
  const winOverlay       = document.getElementById('win-overlay');
  const winReplayBtn     = document.getElementById('win-replay-btn');



  // ─────────────────────────────────────────────
  //  UTILITY – get all drag items & dropzones
  // ─────────────────────────────────────────────
  function getDragItems()  { 
      return [...document.querySelectorAll('.drag-item:not(.locked)')]; 
  }
  function getDropzones()  { return [...document.querySelectorAll('.dropzone')]; }

  // i need to add a web speech synthesis API to read out the question when the question screen is active. i want the speech when the question screen is active and stop when the game screen is active.
  const speechSynthesis = window.speechSynthesis;
  const questionScreen = document.getElementById('question-screen');
  const questionText = questionScreen.querySelector('p').textContent;

  function speakQuestion() {

  if (speechSynthesis.speaking) {
    speechSynthesis.cancel();
  }

  const utterance =
    new SpeechSynthesisUtterance(questionText);

  /* FEMALE VOICE SETTINGS */
  utterance.pitch = 1.3;
  utterance.rate = 0.95;
  utterance.volume = 1;

  const voices = speechSynthesis.getVoices();

  /* FIND FEMALE VOICE */
  const femaleVoice =
    voices.find(voice =>
      voice.name.includes('Female') ||
      voice.name.includes('female') ||
      voice.name.includes('Samantha') ||
      voice.name.includes('Google UK English Female') ||
      voice.name.includes('Microsoft Zira')
    );

  if (femaleVoice) {
    utterance.voice = femaleVoice;
  }

  speechSynthesis.speak(utterance);
}


speechSynthesis.onvoiceschanged = () => {};
document
  .getElementById('question-box')
  .addEventListener('click', () => {

    speakQuestion();

  });

function speakText(text) {

  speechSynthesis.cancel();

  const utterance =
    new SpeechSynthesisUtterance(text);

  utterance.pitch = 1.3;
  utterance.rate = 0.95;
  utterance.volume = 1;

  const voices = speechSynthesis.getVoices();

  const femaleVoice = voices.find(voice =>

    voice.name.includes('Female') ||

    voice.name.includes('female') ||

    voice.name.includes('Samantha') ||

    voice.name.includes('Google UK English Female') ||

    voice.name.includes('Microsoft Zira')

  );

  if (femaleVoice) {
    utterance.voice = femaleVoice;
  }

  speechSynthesis.speak(utterance);
}

  // ─────────────────────────────────────────────
  //  1. DRAGGABLE SETUP
  //     Attach pointer-start listeners to each item
  // ─────────────────────────────────────────────
  function setupDraggables() {
    document.querySelectorAll('.drag-item').forEach(item => {
      item.addEventListener('mousedown',  onDragStart, { passive: false });
      item.addEventListener('touchstart', onDragStart, { passive: false });
    });
  }

  // ─────────────────────────────────────────────
  //  2. DRAG START
  // ─────────────────────────────────────────────
  function onDragStart(e) {
    if (e.target.closest('.drag-item').classList.contains('locked')) return;
    e.preventDefault();

    const item       = e.target.closest('.drag-item');
    speakText(item.textContent.trim());
    const originRect = item.getBoundingClientRect();
    const pointer    = getPointer(e);
    

    // Create a floating clone
    const clone = item.cloneNode(true);
    clone.classList.add('drag-clone', 'dragging-active');
    positionClone(clone, originRect);
    document.body.appendChild(clone);

    item.style.opacity = '0.35';

    state.dragging = { item, clone, originRect, pointer };

    // Global move / end listeners
    document.addEventListener('mousemove', onDragMove, { passive: false });
    document.addEventListener('mouseup',   onDragEnd);
    document.addEventListener('touchmove', onDragMove, { passive: false });
    document.addEventListener('touchend',  onDragEnd);
  }

  // ─────────────────────────────────────────────
  //  3. DRAG MOVEMENT
  // ─────────────────────────────────────────────
  function onDragMove(e) {
    if (!state.dragging) return;
    e.preventDefault();

    const { clone, originRect, pointer: startPointer } = state.dragging;
    const pointer = getPointer(e);
    const dx = pointer.x - startPointer.x;
    const dy = pointer.y - startPointer.y;

    clone.style.left = (originRect.left + dx) + 'px';
    clone.style.top  = (originRect.top  + dy) + 'px';

    // Highlight dropzone under cursor
    highlightDropzones(pointer.x, pointer.y);
  }

  // ─────────────────────────────────────────────
  //  4. DRAG END
  // ─────────────────────────────────────────────
  function onDragEnd(e) {
    if (!state.dragging) return;

    const { item, clone, originRect } = state.dragging;
    const pointer = getPointer(e);

    // Clean up global listeners first
    document.removeEventListener('mousemove', onDragMove);
    document.removeEventListener('mouseup',   onDragEnd);
    document.removeEventListener('touchmove', onDragMove);
    document.removeEventListener('touchend',  onDragEnd);

    // Clear all drag-over highlights
    clearDropzoneHighlights();

    // Check collision
    const hit = getHitDropzone(pointer.x, pointer.y);

    if (hit) {
      validateDrop(item, clone, hit, originRect);
    } else {
      snapBack(item, clone, originRect);
    }

    state.dragging = null;
  }

  // ─────────────────────────────────────────────
  //  5. COLLISION CHECKING
  //     Use SVG getBoundingClientRect for precision
  // ─────────────────────────────────────────────
  function getHitDropzone(px, py) {
    const zones = getDropzones();
    for (const zone of zones) {
      if (zone.classList.contains('correct')) continue;
      const r = zone.getBoundingClientRect();
      if (px >= r.left && px <= r.right && py >= r.top && py <= r.bottom) {
        return zone;
      }
    }
    return null;
  }

  function highlightDropzones(px, py) {
    getDropzones().forEach(zone => {
      if (zone.classList.contains('correct')) return;
      const r = zone.getBoundingClientRect();
      const over = px >= r.left && px <= r.right && py >= r.top && py <= r.bottom;
      zone.classList.toggle('drag-over', over);
    });
  }

  function clearDropzoneHighlights() {
    getDropzones().forEach(z => z.classList.remove('drag-over'));
  }

  // ─────────────────────────────────────────────
  //  6. ANSWER VALIDATION
  // ─────────────────────────────────────────────
  function validateDrop(item, clone, zone, originRect) {
    const dragName   = item.dataset.name;
    const zoneAnswer = zone.dataset.answer;

    if (dragName === zoneAnswer) {
      handleCorrect(item, clone, zone);
    } else {
      handleWrong(item, clone, zone, originRect);
    }
  }

  // ─────────────────────────────────────────────
  //  CORRECT DROP
  // ─────────────────────────────────────────────
  function handleCorrect(item, clone, zone) {
    const zoneRect = zone.getBoundingClientRect();

    const reusableAnswers = [
      "cool-air-sinks",
      "warm-air-rises"
    ];


    const reusableLimit = 2;

  const currentCount = Number(item.dataset.usedCount || 0);
  item.dataset.usedCount = currentCount + 1;



    const isReusable = reusableAnswers.includes(item.dataset.name);

    clone.style.transition = 'left .25s ease, top .25s ease, transform .25s ease';
    clone.style.left = (zoneRect.left + zoneRect.width / 2 - clone.offsetWidth / 2) + 'px';
    clone.style.top  = (zoneRect.top + zoneRect.height / 2 - clone.offsetHeight / 2) + 'px';
    clone.style.transform = 'scale(1) rotate(0deg)';

    setTimeout(() => {
      clone.remove();

      if (isReusable) {

    const placedItem = item.cloneNode(true);

    placedItem.classList.add(
      'locked',
      'snap-anim',
      'placed-copy'
    );

    document.body.appendChild(placedItem);

    item.style.opacity = '1';

    snapItemToZone(placedItem, zone);

    if (Number(item.dataset.usedCount) >= 2) {

      item.style.setProperty(
        'display',
        'none',
        'important'
      );

    }

  }
  else {
        item.style.opacity = '1';
        item.style.display = '';
        item.dataset.usedCount = 0;
        item.classList.add('locked', 'snap-anim');
        snapItemToZone(item, zone);
      }

      zone.classList.remove('drag-over');

  if (!isReusable) {
    zone.classList.add('correct');
  }

  if (isReusable && (currentCount + 1) >= reusableLimit) {
    zone.classList.add('correct');
  }
      

      state.score += 10;
      state.correctCount += 1;
      updateScoreUI();

      spawnStars(zoneRect);

      if (state.correctCount >= state.total) {
        setTimeout(showWin, 700);
      }
    }, 280);
  }
  function snapItemToZone(item, zone) {

    const zoneRect = zone.getBoundingClientRect();

    item.style.position = 'fixed';

    /* PERFECT CENTER ALIGN */
    item.style.left =
      (zoneRect.left + (zoneRect.width - item.offsetWidth) / 2) + 'px';

    item.style.top =
      (zoneRect.top + (zoneRect.height - item.offsetHeight) / 2) + 'px';

    item.style.width = '150px';
    item.style.height = '52px';

    item.style.margin = '0';
    item.style.zIndex = '9999';

    item.style.display = 'flex';
    item.style.alignItems = 'center';
    item.style.justifyContent = 'center';
    item.style.transform = 'none';
  }


  // ─────────────────────────────────────────────
  //  WRONG DROP
  // ─────────────────────────────────────────────
  function handleWrong(item, clone, zone, originRect) {
    // Animate clone back to origin
    clone.style.transition = 'left .45s cubic-bezier(.22,.68,0,1.2), top .45s cubic-bezier(.22,.68,0,1.2), transform .45s';
    clone.style.left      = originRect.left + 'px';
    clone.style.top       = originRect.top  + 'px';
    clone.style.transform = 'scale(1) rotate(0deg)';

    // Shake the zone
    zone.classList.add('wrong');
    zone.addEventListener('animationend', () => zone.classList.remove('wrong'), { once: true });

    // Restore original item after animation
    setTimeout(() => {
      item.style.opacity = '1';
      clone.remove();
    }, 460);
  }

  // ─────────────────────────────────────────────
  //  SNAP BACK (no drop target hit)
  // ─────────────────────────────────────────────
  function snapBack(item, clone, originRect) {
    clone.style.transition = 'left .38s cubic-bezier(.22,.68,0,1.2), top .38s cubic-bezier(.22,.68,0,1.2), transform .38s';
    clone.style.left      = originRect.left + 'px';
    clone.style.top       = originRect.top  + 'px';
    clone.style.transform = 'scale(1) rotate(0deg)';

    setTimeout(() => {
      item.style.opacity = '1';
      clone.remove();
    }, 390);
  }

  // ─────────────────────────────────────────────
  //  CLONE POSITIONING
  // ─────────────────────────────────────────────
  function positionClone(clone, rect) {
    clone.style.position = 'fixed';
    clone.style.left     = rect.left   + 'px';
    clone.style.top      = rect.top    + 'px';
    clone.style.width    = rect.width  + 'px';
    clone.style.height   = rect.height + 'px';
    clone.style.margin   = '0';
    clone.style.zIndex   = '9999';
  }

  // ─────────────────────────────────────────────
  //  POINTER HELPER (mouse + touch)
  // ─────────────────────────────────────────────
  function getPointer(e) {
    if (e.touches && e.touches.length > 0) {
      return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
    if (e.changedTouches && e.changedTouches.length > 0) {
      return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
    }
    return { x: e.clientX, y: e.clientY };
  }

  // ─────────────────────────────────────────────
  //  SCORE UI
  // ─────────────────────────────────────────────
  function updateScoreUI() {
    scoreDisplay.textContent   = `Score: ${state.score}`;
    correctDisplay.textContent = `${state.correctCount} / ${state.total}`;
  }

  // ─────────────────────────────────────────────
  //  STAR BURST EFFECT
  // ─────────────────────────────────────────────
  function spawnStars(rect) {
    // const emojis = ['⭐','🌟','✨','🎉','💛'];
    const cx = rect.left + rect.width  / 2;
    const cy = rect.top  + rect.height / 2;

    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        const star = document.createElement('div');
        star.className  = 'starburst';
        star.textContent = emojis[i % emojis.length];
        star.style.left = (cx + (Math.random() - 0.5) * 60) + 'px';
        star.style.top  = (cy + (Math.random() - 0.5) * 40) + 'px';
        document.body.appendChild(star);
        star.addEventListener('animationend', () => star.remove(), { once: true });
      }, i * 90);
    }
  }

  // ─────────────────────────────────────────────
  //  WIN SCREEN
  // ─────────────────────────────────────────────
  function showWin() {
    winOverlay.classList.add('show');
    winOverlay.setAttribute('aria-hidden', 'false');
    spawnConfetti();
  }

  // function spawnConfetti() {
  //   const emojis = ['🎉','🌈','⭐','🏆','🎊','🐄','🐷','🐑','🐔','🐴'];
  //   for (let i = 0; i < 20; i++) {
  //     setTimeout(() => {
  //       const c = document.createElement('div');
  //       c.className = 'starburst';
  //       c.textContent = emojis[Math.floor(Math.random() * emojis.length)];
  //       c.style.left     = Math.random() * window.innerWidth + 'px';
  //       c.style.top      = Math.random() * window.innerHeight * 0.6 + 'px';
  //       c.style.fontSize = (1.5 + Math.random() * 2) + 'rem';
  //       document.body.appendChild(c);
  //       c.addEventListener('animationend', () => c.remove(), { once: true });
  //     }, i * 60);
  //   }
  // }

  // ─────────────────────────────────────────────
  //  RESET / REPLAY
  // ─────────────────────────────────────────────
  function resetGame() {
    
    // Reset state
    state.score        = 0;
    state.correctCount = 0;
    state.dragging     = null;
    updateScoreUI();

    // Hide win overlay
    winOverlay.classList.remove('show');
    winOverlay.setAttribute('aria-hidden', 'true');

    // Remove any floating clones
    document.querySelectorAll('.drag-clone').forEach(c => c.remove());
    document.querySelectorAll('.placed-copy').forEach(c => c.remove());

    // Remove all locked items that were repositioned
    document.querySelectorAll('.drag-item').forEach(item => {
      item.style.position  = '';
  item.style.left      = '';
  item.style.top       = '';
  item.style.width     = '';
  item.style.zIndex    = '';
  item.style.margin    = '';
  item.style.opacity   = '1';
  item.style.removeProperty('display');

  item.dataset.usedCount = 0;

  item.classList.remove('locked', 'snap-anim', 'dragging-active');
    });

    // Move all drag items back into tray
    document.querySelectorAll('.drag-item').forEach(item => {
      optionsTray.appendChild(item);
      // Re-attach drag listeners
      item.removeEventListener('mousedown',  onDragStart);
      item.removeEventListener('touchstart', onDragStart);
      item.addEventListener('mousedown',  onDragStart, { passive: false });
      item.addEventListener('touchstart', onDragStart, { passive: false });
    });

    // Reset dropzones
getDropzones().forEach(zone => {
  zone.classList.remove('correct', 'wrong', 'drag-over');
});

// Go back to start screen
document.getElementById('question-screen')
  .classList.add('hidden-screen');

document.getElementById('start-screen')
  .classList.add('hidden-screen');

document.getElementById('game-screen')
  .classList.remove('hidden-screen');

}


  // ─────────────────────────────────────────────
  //  INIT
  // ─────────────────────────────────────────────
  function init() {
    setupDraggables();
    updateScoreUI();

    resetBtn.addEventListener('click', resetGame);
    winReplayBtn.addEventListener('click', resetGame);

    // Keyboard accessibility: Enter/Space on drag item focuses drop mode (simplified)
    document.querySelectorAll('.drag-item').forEach(item => {
      item.addEventListener('keydown', e => {
        if ((e.key === 'Enter' || e.key === ' ') && !item.classList.contains('locked')) {
          e.preventDefault();
          item.classList.toggle('kb-selected');
        }
      });
    });
  }
  const gameScreen =
    document.getElementById('game-screen');
  // question play when the question screen is active and stop when the game screen is active.
  const observer = new MutationObserver(mutations => {
    mutations.forEach(mutation => {
      if (mutation.attributeName === 'class') {
        const isQuestionActive = questionScreen.classList.contains('hidden-screen') === false;
        const isGameActive = gameScreen.classList.contains('hidden-screen') === false;
        if (isQuestionActive) {
          speakQuestion();
        } else if (isGameActive) {
          speechSynthesis.cancel();
        }
      }
    });
  });

  observer.observe(questionScreen, { attributes: true });
  observer.observe(gameScreen, { attributes: true });

document.addEventListener('DOMContentLoaded', () => {

  init();

  const startScreen =
    document.getElementById('start-screen');

  const questionScreen =
    document.getElementById('question-screen');



  document
    .getElementById('start-btn')
    .addEventListener('click', () => {

      startScreen.classList.add('hidden-screen');

      questionScreen.classList.remove('hidden-screen');

    });

  document
    .getElementById('question-next-btn')
    .addEventListener('click', () => {

      questionScreen.classList.add('hidden-screen');

      gameScreen.classList.remove('hidden-screen');

    });


    const subtitle =
  document.querySelector('.game-subtitle');

subtitle.addEventListener('mouseenter', () => {

  speakQuestion();

});

    

});