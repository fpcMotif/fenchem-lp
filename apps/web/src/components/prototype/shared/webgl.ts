const FULLSCREEN_VERTEX = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

export const COVER_UV = `
vec2 cover(vec2 uv, vec2 res, vec2 img, float inset) {
  float rs = res.x / res.y;
  float ri = img.x / img.y;
  vec2 s = rs > ri ? vec2(1.0, ri / rs) : vec2(rs / ri, 1.0);
  return (uv - 0.5) * s * inset + 0.5;
}
`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export type FullscreenProgram = {
  program: WebGLProgram;
  dispose: () => void;
};

export function createFullscreenProgram(
  gl: WebGLRenderingContext,
  fragmentSource: string,
): FullscreenProgram | null {
  const vertex = compile(gl, gl.VERTEX_SHADER, FULLSCREEN_VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  return {
    program,
    dispose: () => {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
    },
  };
}

function uploadTexture(
  gl: WebGLRenderingContext,
  image: HTMLImageElement,
  unit: number,
  format: number,
): { texture: WebGLTexture; width: number; height: number } {
  const texture = gl.createTexture();
  if (!texture) {
    throw new Error("texture allocation failed");
  }
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, format, format, gl.UNSIGNED_BYTE, image);
  return { texture, width: image.naturalWidth, height: image.naturalHeight };
}

export function loadTextureFromElement(
  gl: WebGLRenderingContext,
  image: HTMLImageElement,
  unit: number,
  format: number,
  signal?: AbortSignal,
): Promise<{ texture: WebGLTexture; width: number; height: number }> {
  if (image.complete && image.naturalWidth > 0) {
    try {
      return Promise.resolve(uploadTexture(gl, image, unit, format));
    } catch (error) {
      return Promise.reject(error);
    }
  }
  return new Promise((resolve, reject) => {
    const onLoad = () => {
      cleanup();
      if (signal?.aborted) {
        reject(new Error("aborted"));
        return;
      }
      try {
        resolve(uploadTexture(gl, image, unit, format));
      } catch (error) {
        reject(error);
      }
    };
    const onError = () => {
      cleanup();
      reject(new Error(`failed to load ${image.currentSrc || image.src}`));
    };
    const onAbort = () => {
      cleanup();
      reject(new Error("aborted"));
    };
    const cleanup = () => {
      image.removeEventListener("load", onLoad);
      image.removeEventListener("error", onError);
      signal?.removeEventListener("abort", onAbort);
    };
    image.addEventListener("load", onLoad, { once: true });
    image.addEventListener("error", onError, { once: true });
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export function loadTexture(
  gl: WebGLRenderingContext,
  src: string,
  unit: number,
  format: number,
): Promise<{ texture: WebGLTexture; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      try {
        resolve(uploadTexture(gl, image, unit, format));
      } catch (error) {
        reject(error);
      }
    };
    image.onerror = () => reject(new Error(`failed to load ${src}`));
    image.src = src;
  });
}

export function sizeCanvas(canvas: HTMLCanvasElement, gl: WebGLRenderingContext) {
  const scale = Math.min(window.devicePixelRatio || 1, 1.5);
  const width = Math.max(1, Math.round(canvas.clientWidth * scale));
  const height = Math.max(1, Math.round(canvas.clientHeight * scale));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  gl.viewport(0, 0, canvas.width, canvas.height);
  return { width: canvas.width, height: canvas.height };
}
