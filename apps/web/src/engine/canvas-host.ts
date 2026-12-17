import { Application } from "pixi.js";
import { watchResolution } from "./resolution-watcher.ts";
import { themeColor } from "./theme.ts";
import type { ViewCamera } from "./view-camera.ts";

/** host 要素の大きさで PixiJS を初期化し、canvas を host に入れる */
export async function createApplication(host: HTMLElement): Promise<Application> {
  const app = new Application();
  await app.init({
    width: Math.max(1, host.clientWidth),
    height: Math.max(1, host.clientHeight),
    background: themeColor("background"),
    antialias: true,
    autoDensity: true,
    resolution: window.devicePixelRatio,
  });
  host.appendChild(app.canvas);
  return app;
}

/**
 * canvas と、それを載せた host 要素の変化をつなぐ。host の大きさ・画面の解像度・ホイール操作を受ける。
 * PixiJS の resizeTo は window の resize しか見ないため、host 自体のサイズ変化を監視する。
 */
export class CanvasHost {
  private readonly app: Application;
  private readonly host: HTMLElement;
  private readonly camera: ViewCamera;
  private readonly fitToView: () => void;
  private readonly resizeObserver: ResizeObserver;
  private readonly stopWatchingResolution: () => void;
  private readonly onWheel = this.zoomByWheel.bind(this);

  constructor(app: Application, host: HTMLElement, camera: ViewCamera, fitToView: () => void) {
    this.app = app;
    this.host = host;
    this.camera = camera;
    this.fitToView = fitToView;
    app.canvas.addEventListener("wheel", this.onWheel, { passive: false });
    this.resizeObserver = new ResizeObserver(this.resize.bind(this));
    this.resizeObserver.observe(host);
    this.stopWatchingResolution = watchResolution(this.changeResolution.bind(this));
  }

  dispose(): void {
    this.resizeObserver.disconnect();
    this.stopWatchingResolution();
    this.app.canvas.removeEventListener("wheel", this.onWheel);
  }

  private zoomByWheel(event: WheelEvent): void {
    event.preventDefault();
    this.camera.zoomByWheel(event);
  }

  private resize(): void {
    const oldSize = { width: this.app.screen.width, height: this.app.screen.height };
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    if (width === oldSize.width && height === oldSize.height) {
      return;
    }
    this.app.renderer.resize(width, height);
    this.app.stage.hitArea = this.app.screen;
    if (this.camera.movedByUser) {
      // 利用者が見ていた場所を画面中央に保つ
      this.camera.keepCenter(oldSize, { width, height });
    } else {
      this.fitToView();
    }
  }

  private changeResolution(resolution: number): void {
    this.app.renderer.resize(this.app.screen.width, this.app.screen.height, resolution);
  }
}
