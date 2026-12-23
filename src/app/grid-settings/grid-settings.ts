import { Component, inject, output } from '@angular/core';
import {
  MatDialog,
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
  MAT_DIALOG_DATA,
} from '@angular/material/dialog';
import { FormsModule } from '@angular/forms';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatFormField, MatInput, MatLabel } from '@angular/material/input';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { Config, DEFAULT_GRID_SETTINGS } from '../config';
import { Formatter } from '../formatter/formatter';

interface GridSettingsDialogData {
  onChange?: () => void;
}

@Component({
  selector: 'app-grid-settings-dialog',
  templateUrl: './grid-settings-dialog.html',
  styleUrl: './grid-settings-dialog.scss',
  imports: [
    MatDialogTitle,
    MatDialogContent,
    MatDialogActions,
    MatCheckbox,
    MatFormField,
    MatLabel,
    MatInput,
    MatButton,
    FormsModule,
    Formatter,
  ],
})
export class GridSettingsDialog {
  private dialogRef = inject<MatDialogRef<GridSettingsDialog>>(MatDialogRef);
  private data = inject<GridSettingsDialogData | undefined>(MAT_DIALOG_DATA, { optional: true });
  readonly cfg = inject(Config);

  setShowTicks(showTicks: boolean): void {
    this.cfg.showTicks = showTicks;
    this.notifyChange();
  }

  setPrimaryAuto(value: boolean): void {
    this.cfg.gridPrimaryAuto = value;
    this.notifyChange();
  }

  setPrimarySpacing(value: number): void {
    this.cfg.gridPrimarySpacing = value;
    this.notifyChange();
  }

  setSecondaryEnabled(value: boolean): void {
    this.cfg.gridSecondaryEnabled = value;
    this.notifyChange();
  }

  setSecondarySubdivisions(value: number): void {
    this.cfg.gridSecondarySubdivisions = value;
    this.notifyChange();
  }

  resetDefaults(): void {
    this.cfg.showTicks = DEFAULT_GRID_SETTINGS.showTicks;
    this.cfg.gridPrimaryAuto = DEFAULT_GRID_SETTINGS.gridPrimaryAuto;
    this.cfg.gridPrimarySpacing = DEFAULT_GRID_SETTINGS.gridPrimarySpacing;
    this.cfg.gridSecondaryEnabled = DEFAULT_GRID_SETTINGS.gridSecondaryEnabled;
    this.cfg.gridSecondarySubdivisions = DEFAULT_GRID_SETTINGS.gridSecondarySubdivisions;
    this.notifyChange();
  }

  close(): void {
    this.dialogRef.close();
  }

  private notifyChange(): void {
    this.data?.onChange?.();
  }
}

@Component({
  selector: 'app-grid-settings',
  templateUrl: './grid-settings.html',
  imports: [MatButton, MatTooltip, MatIcon],
})
export class GridSettings {
  private dialog = inject(MatDialog);

  readonly changed = output<void>();

  openDialog(): void {
    this.dialog.open(GridSettingsDialog, {
      width: '460px',
      maxWidth: '95vw',
      panelClass: 'dialog',
      autoFocus: false,
      data: {
        onChange: () => this.changed.emit(),
      } satisfies GridSettingsDialogData,
    });
  }
}
