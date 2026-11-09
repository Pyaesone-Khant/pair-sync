export enum PairStatus {
  PendingHandshake = 'PendingHandshake',
  Active = 'Active',
  Revoked = 'Revoked',
}

export interface PairProperties {
  id: string;
  localDeviceId: string;
  peerDeviceId: string;
  peerPublicKey: string;
  status?: PairStatus;
  createdAt?: number;
  peerName?: string | null;
  peerAvatarUrl?: string | null;
}

/**
 * Domain entity representing an exclusive bidirectional relationship
 * established between two specific devices.
 * Strictly adheres to CONTEXT.md and ADR 0001.
 */
export class Pair {
  public readonly id: string;
  public readonly localDeviceId: string;
  public readonly peerDeviceId: string;
  public readonly peerPublicKey: string;
  public readonly createdAt: number;
  private _status: PairStatus;
  private _peerName: string | null;
  private _peerAvatarUrl: string | null;

  constructor(props: PairProperties) {
    if (props.localDeviceId === props.peerDeviceId) {
      throw new Error('Cannot establish Pair with self');
    }

    this.id = props.id;
    this.localDeviceId = props.localDeviceId;
    this.peerDeviceId = props.peerDeviceId;
    this.peerPublicKey = props.peerPublicKey;
    this._status = props.status ?? PairStatus.PendingHandshake;
    this.createdAt = props.createdAt ?? Date.now();
    this._peerName = props.peerName ?? null;
    this._peerAvatarUrl = props.peerAvatarUrl ?? null;
  }

  public get status(): PairStatus {
    return this._status;
  }

  public get peerName(): string | null {
    return this._peerName;
  }

  public get peerAvatarUrl(): string | null {
    return this._peerAvatarUrl;
  }

  public setPeerProfile(name: string, avatarUrl?: string | null): void {
    this._peerName = name;
    this._peerAvatarUrl = avatarUrl ?? null;
  }

  public getPeerInitials(): string {
    if (this._peerName) {
      const parts = this._peerName.trim().split(' ').filter(Boolean);
      if (parts.length >= 2) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      }
      if (parts.length === 1 && parts[0].length > 0) {
        return parts[0][0].toUpperCase();
      }
    }
    return 'P';
  }

  public isActive(): boolean {
    return this._status === PairStatus.Active;
  }

  public activate(): void {
    this._status = PairStatus.Active;
  }

  public revoke(): void {
    this._status = PairStatus.Revoked;
  }

  /**
   * Computes a deterministic broadcast room ID shared between both devices.
   */
  public getPairRoomId(): string {
    return [this.localDeviceId, this.peerDeviceId].sort().join('_');
  }
}
