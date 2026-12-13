import * as THREE from 'three';

export function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function createRobloxStudTexture(
  renderer: THREE.WebGLRenderer,
  repeatX = 1,
  repeatY = 1,
  style: 'stud' | 'neon' | 'ice' | 'stone' = 'stud'
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Neutral white base so MeshStandardMaterial.color tints it cleanly
  ctx.fillStyle = '#efefef';
  ctx.fillRect(0, 0, size, size);

  if (style === 'neon') {
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, size - 16, size - 16);
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, size - 48, size - 48);
  } else if (style === 'ice') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(20, 40);
    ctx.lineTo(140, 110);
    ctx.lineTo(220, 70);
    ctx.moveTo(60, 210);
    ctx.lineTo(190, 150);
    ctx.stroke();
  } else if (style === 'stone') {
    ctx.fillStyle = '#dedede';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 180; i++) {
      const x = (i * 73) % size;
      const y = (i * 137) % size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.08)';
      ctx.fillRect(x, y, 10, 10);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, size - 4, size - 4);
  } else {
    // Classic 2x2 Roblox stud grid per tile
    const step = size / 2;
    for (let gx = 0; gx < 2; gx++) {
      for (let gy = 0; gy < 2; gy++) {
        const cx = gx * step + step / 2;
        const cy = gy * step + step / 2;
        const r = step * 0.28;

        // Subtle tile border
        ctx.strokeStyle = 'rgba(0,0,0,0.1)';
        ctx.lineWidth = 3;
        ctx.strokeRect(gx * step + 1, gy * step + 1, step - 2, step - 2);

        // Stud shadow ring
        ctx.beginPath();
        ctx.arc(cx + 2, cy + 4, r + 3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fill();

        // Stud raised body
        const grad = ctx.createRadialGradient(
          cx - r * 0.25,
          cy - r * 0.25,
          r * 0.1,
          cx,
          cy,
          r
        );
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.7, '#e2e2e2');
        grad.addColorStop(1, '#bcbcbc');

        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();

        // Top rim highlight
        ctx.beginPath();
        ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    4,
    size / 2,
    size / 2,
    size / 2
  );
  grad.addColorStop(0, 'rgba(0,0,0,0.58)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyDomeTexture(
  topColor: string,
  midColor: string,
  horizonColor: string,
  stars = false
): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, topColor);
  grad.addColorStop(0.52, midColor);
  grad.addColorStop(1, horizonColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (stars) {
    for (let i = 0; i < 220; i++) {
      const x = (i * 97 + 19) % width;
      const y = (i * 53 + 7) % (height * 0.65);
      const r = i % 5 === 0 ? 1.8 : 1.0;
      ctx.fillStyle =
        i % 7 === 0 ? 'rgba(147, 197, 253, 0.85)' : 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
