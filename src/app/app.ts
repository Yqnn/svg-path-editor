import {
  Component,
  ChangeDetectorRef,
  HostListener,
  afterNextRender,
  inject,
  viewChild,
} from '@angular/core';
import { SvgPath, SvgItem, Point, SvgPoint, SvgControlPoint, formatNumber } from '../lib/svg';
import type { SvgCommandType, SvgCommandTypeAny } from '../lib/svg-command-types';
import { MatIconRegistry, MatIcon } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { Storage } from './storage';
import { Canvas } from './canvas/canvas';
import { Image } from './image';
import { UploadImage } from './upload-image/upload-image';
import { Config } from './config';
import { browserComputePathBoundingBox } from './svg-bbox';
import { reversePath } from '../lib/reverse-path';
import { optimizePath } from '../lib/optimize-path';
import { changePathOrigin } from '../lib/change-path-origin';
import { KEYBOARD } from './constants/keyboard.const';
import { NgClass, NgStyle } from '@angular/common';
import { MatButton, MatMiniFabButton, MatIconButton } from '@angular/material/button';
import { CdkScrollable } from '@angular/cdk/scrolling';
import { Expandable } from './expandable/expandable';
import { FormsModule } from '@angular/forms';
import { MatTooltip } from '@angular/material/tooltip';
import { Open } from './open/open';
import { Save } from './save/save';
import { MatMenuTrigger, MatMenu, MatMenuContent, MatMenuItem } from '@angular/material/menu';
import { Formatter } from './formatter/formatter';
import { MatCheckbox } from '@angular/material/checkbox';
import { KeyboardNavigable } from './keyboard-navigable/keyboard-navigable';
import { Export } from './export/export';
import { Share } from './share/share';
import { Import } from './import/import';
import { MatSlider, MatSliderThumb } from '@angular/material/slider';
import { kDefaultPath } from './constants/default-path.const';
import { GridSettings } from './grid-settings/grid-settings';

@Component({
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.scss',
  imports: [
    MatButton,
    MatIcon,
    CdkScrollable,
    Expandable,
    FormsModule,
    MatTooltip,
    Open,
    Save,
    MatMiniFabButton,
    MatMenuTrigger,
    NgClass,
    Formatter,
    MatCheckbox,
    KeyboardNavigable,
    MatIconButton,
    NgStyle,
    UploadImage,
    Export,
    Share,
    Canvas,
    Import,
    MatMenu,
    MatMenuContent,
    MatMenuItem,
    MatSlider,
    MatSliderThumb,
    GridSettings,
  ],
})
export class App {
  cfg = inject(Config);
  private storage = inject(Storage);
  private cd = inject(ChangeDetectorRef);

  // SvgPath path data model:
  parsedPath: SvgPath;
  targetPoints: SvgPoint[] = [];
  controlPoints: SvgControlPoint[] = [];

  // Raw path:
  _rawPath = this.storage.getPath()?.path || kDefaultPath;
  pathName = '';
  invalidSyntax = false;

  // Undo/redo
  history: string[] = [];
  historyCursor = -1;
  historyDisabled = false;

  //  Path operations panel inputs:
  scaleX = 1;
  scaleY = 1;
  translateX = 0;
  translateY = 0;
  rotateX = 0;
  rotateY = 0;
  rotateAngle = 0;
  roundValuesDecimals = 1;

  // Canvas Data:
  readonly canvas = viewChild(Canvas);
  canvasWidth = 100;
  canvasHeight = 100;
  strokeWidth = 1;

  // Dragged & hovered elements
  draggedPoint: SvgPoint | null = null;
  focusedItem: SvgItem | null = null;
  hoveredItem: SvgItem | null = null;
  wasCanvasDragged = false;
  draggedIsNew = false;
  dragging = false;
  cursorPosition?: Point & { decimals?: number };
  hoverPosition?: Point;

  // Images
  images: Image[] = [];
  focusedImage: Image | null = null;

  // UI State
  isLeftPanelOpened = true;
  isContextualMenuOpened = false;
  isEditingImages = false;
  hasToggledLeftPanel = false;

  // Utility functions:
  max = Math.max;
  trackByIndex = (idx: number, _: unknown) => idx;
  formatNumber = (v: number) => formatNumber(v, 4);

  constructor() {
    const matRegistry = inject(MatIconRegistry);
    const sanitizer = inject(DomSanitizer);

    for (const icon of [
      'delete',
      'logo',
      'more',
      'github',
      'zoom_in',
      'zoom_out',
      'zoom_fit',
      'sponsor',
    ]) {
      matRegistry.addSvgIcon(
        icon,
        sanitizer.bypassSecurityTrustResourceUrl(`./assets/${icon}.svg`),
      );
    }
    this.parsedPath = new SvgPath('');
    this.reloadPath(this.rawPath, true);

    afterNextRender(() => {
      this.zoomAuto();
      this.cd.markForCheck();
    });
  }

  @HostListener('document:keydown', ['$event']) onKeyDown($event: KeyboardEvent) {
    const tag = $event.target instanceof Element ? $event.target.tagName : null;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
      if (
        $event.shiftKey &&
        ($event.metaKey || $event.ctrlKey) &&
        $event.key.toLowerCase() === KEYBOARD.KEYS.UNDO
      ) {
        this.redo();
        $event.preventDefault();
      } else if (
        ($event.metaKey || $event.ctrlKey) &&
        $event.key.toLowerCase() === KEYBOARD.KEYS.UNDO
      ) {
        this.undo();
        $event.preventDefault();
      } else if (
        !$event.metaKey &&
        !$event.ctrlKey &&
        KEYBOARD.PATTERNS.SVG_COMMAND.test($event.key)
      ) {
        const isLower = $event.key === $event.key.toLowerCase();
        const key = $event.key.toUpperCase() as SvgCommandType;
        if (isLower) {
          // Item insertion
          const lastItem = this.parsedPath.path.length
            ? this.parsedPath.path[this.parsedPath.path.length - 1]
            : null;
          const prevItem = this.focusedItem || lastItem;
          if (this.canInsertAfter(prevItem, key)) {
            this.insert(key, prevItem, false);
            $event.preventDefault();
          }
        } else if (!isLower && this.focusedItem && this.canConvert(this.focusedItem, key)) {
          // Item conversion
          this.insert(key, this.focusedItem, true);
          $event.preventDefault();
        }
      } else if (
        $event.key === KEYBOARD.KEYS.ENTER &&
        !$event.metaKey &&
        !$event.ctrlKey &&
        !$event.altKey &&
        !$event.shiftKey &&
        !$event.isComposing &&
        this.draggedIsNew &&
        this.dragging
      ) {
        this.canvas()?.stopDrag();
        $event.preventDefault();
      } else if (!$event.metaKey && !$event.ctrlKey && $event.key === KEYBOARD.KEYS.ESCAPE) {
        if (this.dragging) {
          // If an element is being dragged, undo by reloading the current history entry
          this.reloadPath(this.history[this.historyCursor]);
        } else if (this.canvas()) {
          // stopDrag will unselect selected item if any
          this.canvas()?.stopDrag();
        }
        $event.preventDefault();
      } else if (
        !$event.metaKey &&
        !$event.ctrlKey &&
        ($event.key === KEYBOARD.KEYS.DELETE || $event.key === KEYBOARD.KEYS.BACKSPACE)
      ) {
        if (this.focusedItem && this.canDelete(this.focusedItem)) {
          this.delete(this.focusedItem);
          $event.preventDefault();
        }
        if (this.focusedImage) {
          this.deleteImage(this.focusedImage);
          $event.preventDefault();
        }
      }
    }
  }
  get decimals() {
    return this.cfg.snapToGrid ? 0 : this.cfg.decimalPrecision;
  }

  get rawPath(): string {
    return this._rawPath;
  }
  set rawPath(value: string) {
    this._rawPath = value;
    this.pushHistory();
  }

  setIsDragging(dragging: boolean) {
    this.dragging = dragging;
    this.setHistoryDisabled(dragging);
    if (!dragging) {
      this.draggedIsNew = false;
    }
  }

  setCursorPosition(position?: Point & { decimals?: number }) {
    this.cursorPosition = position;
  }

  setHoverPosition(position?: Point) {
    this.hoverPosition = position;
  }

  setHistoryDisabled(value: boolean) {
    this.historyDisabled = value;
    if (!value) {
      this.pushHistory();
    }
  }

  pushHistory() {
    if (!this.historyDisabled && this.rawPath !== this.history[this.historyCursor]) {
      this.historyCursor++;
      this.history.splice(
        this.historyCursor,
        this.history.length - this.historyCursor,
        this.rawPath,
      );
      this.storage.addPath(null, this.rawPath);
    }
  }

  canUndo(): boolean {
    return this.historyCursor > 0 && !this.isEditingImages;
  }

  undo() {
    if (this.canUndo()) {
      this.historyDisabled = true;
      this.historyCursor--;
      this.reloadPath(this.history[this.historyCursor]);
      this.historyDisabled = false;
    }
  }

  canRedo(): boolean {
    return this.historyCursor < this.history.length - 1 && !this.isEditingImages;
  }

  redo() {
    if (this.canRedo()) {
      this.historyDisabled = true;
      this.historyCursor++;
      this.reloadPath(this.history[this.historyCursor]);
      this.historyDisabled = false;
    }
  }

  updateViewPort(x: number, y: number, w: number | null, h: number | null, force = false) {
    if (!force && this.cfg.viewPortLocked) {
      return;
    }
    if (w === null && h !== null) {
      w = (this.canvasWidth * h) / this.canvasHeight;
    }
    if (h === null && w !== null) {
      h = (this.canvasHeight * w) / this.canvasWidth;
    }
    if (!w || !h) {
      return;
    }

    this.cfg.viewPortX = parseFloat((1 * x).toPrecision(6));
    this.cfg.viewPortY = parseFloat((1 * y).toPrecision(6));
    this.cfg.viewPortWidth = parseFloat((1 * w).toPrecision(4));
    this.cfg.viewPortHeight = parseFloat((1 * h).toPrecision(4));
    this.strokeWidth = this.cfg.viewPortWidth / this.canvasWidth;
  }

  insert(type: SvgCommandTypeAny, after: SvgItem | null, convert: boolean) {
    if (convert) {
      if (after) {
        this.focusedItem = this.parsedPath.changeType(
          after,
          after.relative ? (type.toLowerCase() as SvgCommandTypeAny) : type,
        );
        this.afterModelChange();
      }
    } else {
      this.draggedIsNew = true;
      const pts = this.targetPoints;
      let point1: Point;

      let newItem: SvgItem | null = null;
      if (after) {
        point1 = after.targetLocation();
      } else if (pts.length === 0) {
        newItem = SvgItem.Make(['M', '0', '0']);
        this.parsedPath.insert(newItem);
        point1 = new Point(0, 0);
      } else {
        point1 = pts[pts.length - 1];
      }

      if (type.toLowerCase() !== 'm' || !newItem) {
        const relative = type.toLowerCase() === type;
        const X = (relative ? 0 : point1.x).toString();
        const Y = (relative ? 0 : point1.y).toString();
        switch (type.toLocaleLowerCase()) {
          case 'm':
          case 'l':
          case 't':
            newItem = SvgItem.Make([type, X, Y]);
            break;
          case 'h':
            newItem = SvgItem.Make([type, X]);
            break;
          case 'v':
            newItem = SvgItem.Make([type, Y]);
            break;
          case 's':
          case 'q':
            newItem = SvgItem.Make([type, X, Y, X, Y]);
            break;
          case 'c':
            newItem = SvgItem.Make([type, X, Y, X, Y, X, Y]);
            break;
          case 'a':
            newItem = SvgItem.Make([type, '1', '1', '0', '0', '0', X, Y]);
            break;
          case 'z':
            newItem = SvgItem.Make([type]);
        }
        if (newItem) {
          this.parsedPath.insert(newItem, after ?? undefined);
        }
      }
      this.setHistoryDisabled(true);
      this.afterModelChange();

      if (newItem) {
        this.focusedItem = newItem;
        this.draggedPoint = newItem.targetLocation();
      }
    }
  }

  zoomAuto() {
    if (this.cfg.viewPortLocked) {
      return;
    }
    const bbox = browserComputePathBoundingBox(this.rawPath);

    const k = this.canvasHeight / this.canvasWidth;
    let w = bbox.width + 2;
    let h = bbox.height + 2;
    if (k < h / w) {
      w = h / k;
    } else {
      h = k * w;
    }

    this.updateViewPort(bbox.x - 1, bbox.y - 1, w, h);
  }

  scale(x: number, y: number) {
    this.parsedPath.scale(1 * x, 1 * y);
    this.scaleX = 1;
    this.scaleY = 1;
    this.afterModelChange();
  }

  translate(x: number, y: number) {
    this.parsedPath.translate(1 * x, 1 * y);
    this.translateX = 0;
    this.translateY = 0;
    this.afterModelChange();
  }

  rotate(x: number, y: number, angle: number) {
    this.parsedPath.rotate(1 * x, 1 * y, 1 * angle);
    this.afterModelChange();
  }

  setRelative(rel: boolean) {
    this.parsedPath.setRelative(rel);
    this.afterModelChange();
  }

  reverse() {
    reversePath(this.parsedPath);
    this.afterModelChange();
  }

  optimize() {
    optimizePath(this.parsedPath, {
      removeUselessCommands: true,
      useHorizontalAndVerticalLines: true,
      useRelativeAbsolute: true,
      useReverse: true,
      useShorthands: true,
    });
    this.cfg.minifyOutput = true;
    this.afterModelChange();
  }

  setValue(item: SvgItem, idx: number, val: number) {
    if (!isNaN(val)) {
      item.values[idx] = val;
      this.parsedPath.refreshAbsolutePositions();
      this.afterModelChange();
    }
  }

  delete(item: SvgItem) {
    this.focusedItem = null;
    this.parsedPath.delete(item);
    this.afterModelChange();
  }

  useAsOrigin(item: SvgItem, subpathOnly?: boolean) {
    const idx = this.parsedPath.path.indexOf(item);
    changePathOrigin(this.parsedPath, idx, subpathOnly);
    this.afterModelChange();
    this.focusedItem = null;
  }

  reverseSubPath(item: SvgItem) {
    const idx = this.parsedPath.path.indexOf(item);
    reversePath(this.parsedPath, idx);
    this.afterModelChange();
    this.focusedItem = null;
  }

  afterModelChange() {
    this.reloadPoints();
    this.rawPath = this.parsedPath.asString(4, this.cfg.minifyOutput);
    if (this.focusedItem && this.parsedPath.path.indexOf(this.focusedItem) === -1) {
      this.focusedItem = null;
    }
  }

  roundValues(decimals: number) {
    this.reloadPath(this.parsedPath.asString(decimals, this.cfg.minifyOutput));
  }

  canDelete(item: SvgItem): boolean {
    const idx = this.parsedPath.path.indexOf(item);
    return idx > 0;
  }
  canInsertAfter(item: SvgItem | null, type: SvgCommandType): boolean {
    let previousType: SvgCommandType | null = null;
    if (item !== null) {
      previousType = item.getType().toUpperCase() as SvgCommandType;
    } else if (this.parsedPath.path.length > 0) {
      previousType = this.parsedPath.path[this.parsedPath.path.length - 1]
        .getType()
        .toUpperCase() as SvgCommandType;
    }
    if (!previousType) {
      return type !== 'Z';
    }
    if (previousType === 'M') {
      return type !== 'M' && type !== 'Z' && type !== 'T' && type !== 'S';
    }
    if (previousType === 'Z') {
      return type !== 'Z' && type !== 'T' && type !== 'S';
    }
    if (previousType === 'C' || previousType === 'S') {
      return type !== 'T';
    }
    if (previousType === 'Q' || previousType === 'T') {
      return type !== 'S';
    }
    return type !== 'T' && type !== 'S';
  }
  canConvert(item: SvgItem, to: SvgCommandType): boolean {
    const idx = this.parsedPath.path.indexOf(item);
    if (idx === 0) {
      return false;
    }
    if (idx > 0) {
      return this.canInsertAfter(this.parsedPath.path[idx - 1], to);
    }
    return false;
  }
  canUseAsOrigin(item: SvgItem): boolean {
    return item.getType().toUpperCase() !== 'Z' && this.parsedPath.path.indexOf(item) > 1;
  }

  hasSubPaths(): boolean {
    let moveCount = 0;
    for (const command of this.parsedPath.path) {
      if (command.getType(true) === 'M') {
        moveCount++;
        if (moveCount == 2) {
          return true;
        }
      }
    }
    return false;
  }

  getTooltip(item: SvgItem, idx: number): string {
    const labels: Record<SvgCommandTypeAny, string[]> = {
      M: ['x', 'y'],
      m: ['dx', 'dy'],
      L: ['x', 'y'],
      l: ['dx', 'dy'],
      V: ['y'],
      v: ['dy'],
      H: ['x'],
      h: ['dx'],
      C: ['x1', 'y1', 'x2', 'y2', 'x', 'y'],
      c: ['dx1', 'dy1', 'dx2', 'dy2', 'dx', 'dy'],
      S: ['x2', 'y2', 'x', 'y'],
      s: ['dx2', 'dy2', 'dx', 'dy'],
      Q: ['x1', 'y1', 'x', 'y'],
      q: ['dx1', 'dy1', 'dx', 'dy'],
      T: ['x', 'y'],
      t: ['dx', 'dy'],
      A: ['rx', 'ry', 'x-axis-rotation', 'large-arc-flag', 'sweep-flag', 'x', 'y'],
      a: ['rx', 'ry', 'x-axis-rotation', 'large-arc-flag', 'sweep-flag', 'dx', 'dy'],
      Z: [],
      z: [],
    };
    const commandType = item.getType() as SvgCommandTypeAny;
    return labels[commandType][idx];
  }

  openPath(newPath: string, name: string): void {
    this.pathName = name;
    this.history = [];
    this.historyCursor = -1;
    this.reloadPath(newPath, true);
  }

  reloadPath(newPath: string, autozoom = false): void {
    this.hoveredItem = null;
    this.focusedItem = null;
    this.rawPath = newPath;
    this.invalidSyntax = false;
    try {
      this.parsedPath = new SvgPath(this.rawPath);
      this.reloadPoints();
      if (autozoom) {
        this.zoomAuto();
      }
    } catch {
      this.invalidSyntax = true;
      if (!this.parsedPath) {
        this.parsedPath = new SvgPath('');
      }
    }
  }

  reloadPoints(): void {
    this.targetPoints = this.parsedPath.targetLocations();
    this.controlPoints = this.parsedPath.controlLocations();
  }

  toggleLeftPanel(): void {
    this.hasToggledLeftPanel = true;
    this.isLeftPanelOpened = !this.isLeftPanelOpened;
  }

  onGridSettingsChange(): void {
    this.cd.markForCheck();
  }

  deleteImage(image: Image): void {
    this.images = this.images.filter((item) => item !== image);
    this.focusedImage = null;
  }

  addImage(newImage: Image): void {
    this.focusedImage = newImage;
    this.images = [...this.images, newImage];
  }

  setImageOpacity(image: Image, opacity: number): void {
    image.opacity = opacity;
    this.refreshImages();
  }

  togglePreserveAspectRatio(image: Image): void {
    image.preserveAspectRatio = !image.preserveAspectRatio;
    this.refreshImages();
  }

  private refreshImages(): void {
    this.images = [...this.images];
  }

  cancelAddImage(): void {
    if (this.images.length === 0) {
      this.isEditingImages = false;
      this.focusedImage = null;
    }
  }

  toggleImageEditing(upload: UploadImage): void {
    this.isEditingImages = !this.isEditingImages;
    this.focusedImage = null;
    this.focusedItem = null;
    if (this.isEditingImages && this.images.length === 0) {
      upload.openDialog();
    }
  }

  focusItem(it: SvgItem | null): void {
    if (it !== this.focusedItem) {
      this.focusedItem = it;
      if (this.focusedItem) {
        const idx = this.parsedPath.path.indexOf(this.focusedItem);
        document.getElementById(`svg_command_row_${idx}`)?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
        });
      }
    }
  }
}
