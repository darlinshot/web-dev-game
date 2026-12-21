const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`Console error: ${msg.text()}`);
    else console.log(`Console ${msg.type()}: ${msg.text()}`);
  });
  page.on('pageerror', err => errors.push(`Page error: ${err.message}`));
  page.on('requestfailed', req => errors.push(`Network error: ${req.url()} - ${req.failure()?.errorText}`));
  
  try {
    console.log('Navigating to game dev server...');
    await page.goto('http://localhost:5173/', { waitUntil: 'networkidle', timeout: 30000 });
    
    // Click Start Game button
    console.log('Clicking Start Game...');
    await page.getByRole('button', { name: /start game|bắt đầu trò chơi/i }).click();
    
    // Wait for canvas to appear
    await page.waitForSelector('.game-canvas canvas', { timeout: 10000 });
    await page.waitForTimeout(3000); // Let scene load
    
    // Check canvas count and WebGL
    const canvasCount = await page.locator('.game-canvas canvas').count();
    const webgl = await page.evaluate(() => {
      const canvas = document.querySelector('.game-canvas canvas');
      return Boolean(canvas?.getContext('webgl2') || canvas?.getContext('webgl'));
    });
    
    console.log(`Canvas count: ${canvasCount}`);
    console.log(`WebGL active: ${webgl}`);
    
    // Wait for monster to load and diagnostic material to be applied
    await page.waitForTimeout(3000);
    
    // Wait for a render frame after diagnostic material is applied
    await page.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(resolve));
      await new Promise(resolve => requestAnimationFrame(resolve));
    });
    
    // Project monster world position to screen coordinates
    const screenPos = await page.evaluate(async () => {
      const session = window.__gameSession;
      if (!session || !session.debugTree) return { error: 'No game session' };
      
      const tree = session.debugTree;
      const camera = tree.scene.getObjectByProperty('type', 'PerspectiveCamera');
      if (!camera) return { error: 'No camera' };
      
      // Find monster
      function findNode(node, name) {
        if (node.name === name) return node;
        for (const child of node.children) {
          const found = findNode(child, name);
          if (found) return found;
        }
        return null;
      }
      
      const monsterShowcase = findNode(tree.root, 'MonsterShowcase');
      if (!monsterShowcase || !monsterShowcase.monster) return { error: 'No monster' };
      
      const monsterObj = monsterShowcase.monster.getObject3D();
      if (!monsterObj) return { error: 'No monster object3d' };
      
      // Get monster world bounding box center
      const box = new THREE.Box3().setFromObject(monsterObj);
      const center = box.getCenter(new THREE.Vector3());
      
      // Project to screen
      camera.updateWorldMatrix(true, true);
      const projScreenMatrix = new THREE.Matrix4();
      projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const ndc = center.clone().applyMatrix4(projScreenMatrix);
      
      // Convert NDC to screen coordinates
      const screenX = Math.floor((ndc.x * 0.5 + 0.5) * window.innerWidth);
      const screenY = Math.floor((-ndc.y * 0.5 + 0.5) * window.innerHeight);
      
      return {
        worldCenter: center.toArray(),
        screenPosition: { x: screenX, y: screenY },
        ndc: ndc.toArray(),
        cameraPosition: camera.position.toArray(),
        cameraRotation: camera.rotation.toArray()
      };
    });
    
    console.log('Monster screen position:', screenPos);
    
    // Now sample around the predicted position
    const w = await page.evaluate(() => window.innerWidth);
    const h = await page.evaluate(() => window.innerHeight);
    const predX = screenPos.screenPosition?.x || 640;
    const predY = screenPos.screenPosition?.y || 360;
    
    // Check monster visibility by reading pixel data from multiple screen positions
    await page.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(resolve));
      await new Promise(resolve => requestAnimationFrame(resolve));
    });
    
    const pixelData = await page.evaluate(() => {
      const canvas = document.querySelector('.game-canvas canvas');
      if (!canvas) return { error: 'No canvas' };
      
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (!gl) return { error: 'No WebGL context' };
      
      const w = canvas.width;
      const h = canvas.height;
      
      const positions = [
        { name: 'predicted', x: Math.floor(predX), y: Math.floor(predY) },
        { name: 'pred_x-50', x: Math.floor(predX - 50), y: Math.floor(predY) },
        { name: 'pred_x+50', x: Math.floor(predX + 50), y: Math.floor(predY) },
        { name: 'pred_y-50', x: Math.floor(predX), y: Math.floor(predY - 50) },
        { name: 'pred_y+50', x: Math.floor(predX), y: Math.floor(predY + 50) },
        { name: 'center', x: Math.floor(w/2), y: Math.floor(h/2) },
      ];
      
      const results = {};
      for (const pos of positions) {
        const pixel = new Uint8Array(4);
        gl.readPixels(pos.x, pos.y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        results[pos.name] = { x: pos.x, y: pos.y, r: pixel[0], g: pixel[1], b: pixel[2], a: pixel[3] };
      }
      
      return { positions: results, canvasSize: { width: w, height: h } };
    });
    
    console.log('Screen positions:');
    for (const [name, data] of Object.entries(pixelData.positions)) {
      const { r, g, b, a } = data;
      const isMagenta = r > 200 && g < 50 && b > 200; // ff00ff = magenta
      const isNonBlack = r > 10 || g > 10 || b > 10;
      console.log(`  ${name} (${data.x},${data.y}): RGBA(${r},${g},${b},${a}) Magenta=${isMagenta} NonBlack=${isNonBlack}`);
    }
    
    const anyNonBlack = Object.values(pixelData.positions).some(p => p.r > 10 || p.g > 10 || p.b > 10);
    console.log(`Any non-black at sampled positions: ${anyNonBlack}`);
    
    // Take screenshot for visual verification
    await page.screenshot({ path: '/tmp/monster-diagnostic.png', fullPage: true });
    console.log('Screenshot saved to /tmp/monster-diagnostic.png');
    
    // Also check monster info with diagnostic material
    const monsterInfo = await page.evaluate(async () => {
      const session = window.__gameSession;
      if (!session || !session.debugTree) return { error: 'No game session (DEV mode only)' };
      
      const tree = session.debugTree;
      const root = tree.root;
      
      function findNode(node, name) {
        if (node.name === name) return node;
        for (const child of node.children) {
          const found = findNode(child, name);
          if (found) return found;
        }
        return null;
      }
      
      const monsterShowcase = findNode(root, 'MonsterShowcase');
      if (!monsterShowcase) return { error: 'MonsterShowcase not found' };
      
      const monsterController = monsterShowcase.monster;
      if (!monsterController) return { error: 'No monster controller' };
      
      const monsterObj = monsterController.getObject3D();
      if (!monsterObj) return { error: 'No monster object3d' };
      
      monsterObj.updateWorldMatrix(true, true);
      const worldPos = new THREE.Vector3();
      const worldQuat = new THREE.Quaternion();
      const worldScale = new THREE.Vector3();
      monsterObj.matrixWorld.decompose(worldPos, worldQuat, worldScale);
      
      const box = new THREE.Box3().setFromObject(monsterObj);
      
      // Check layers
      let monsterLayers = 0;
      monsterObj.traverse(obj => {
        if (obj.layers) monsterLayers |= obj.layers.mask;
      });
      
      // Camera layers
      const camera = tree.scene.getObjectByProperty('type', 'PerspectiveCamera');
      let cameraLayers = 0;
      if (camera && camera.layers) cameraLayers = camera.layers.mask;
      
      return {
        monsterPosition: worldPos.toArray(),
        worldBox: { min: box.min.toArray(), max: box.max.toArray() },
        monsterLayers,
        cameraLayers,
        frustumCheck: true
      };
    });
    
    console.log('Monster layers:', monsterInfo.monsterLayers);
    console.log('Camera layers:', monsterInfo.cameraLayers);
    console.log('Monster position:', monsterInfo.monsterPosition);
    
  } catch (e) {
    console.error('Error:', e.message);
    errors.push(e.message);
  }
  
  console.log('\n=== Errors ===');
  if (errors.length === 0) {
    console.log('No errors!');
  } else {
    errors.forEach(e => console.log(e));
  }
  
  await browser.close();
})();