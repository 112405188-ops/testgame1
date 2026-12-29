/* ==========================================================================
   《水豚激流大競速》 Serverless WebRTC P2P Network Manager (GitHub Pages Ready!)
   - Uses PeerJS WebRTC DataChannel for cross-device internet play without any backend
   - Includes BroadcastChannel fallback so multi-tab local/offline testing also works 100%
   ========================================================================== */

class CapyLinkNetwork {
  constructor() {
    this.peer = null;
    this.conn = null;
    this.bc = null;
    this.roomCode = null;
    this.role = 'p1'; // 'p1' (host) | 'p2' (guest)
    this.connected = false;
    this.onMessage = null;
    this.onStatusChange = null;
    this._bcPingTimer = null;
  }

  /** Build clean shareable link based on current hosted URL (works on GitHub Pages & localhost) */
  getInviteUrl(roomCode) {
    const base = window.location.href.split('?')[0].split('#')[0];
    return `${base}?room=${encodeURIComponent(roomCode)}`;
  }

  /** Parse either a full URL (https://.../?room=XXXX) or a raw room code (XXXX) */
  static extractRoomCode(inputStr) {
    if (!inputStr) return null;
    const trimmed = inputStr.trim();
    if (!trimmed) return null;

    // Try parsing as URL with ?room=...
    try {
      if (trimmed.includes('://') || trimmed.includes('?')) {
        const qIndex = trimmed.indexOf('?');
        if (qIndex >= 0) {
          const search = trimmed.slice(qIndex);
          const params = new URLSearchParams(search.split('#')[0]);
          const r = params.get('room');
          if (r && r.trim()) {
            return r.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
          }
        }
      }
    } catch (_) {}

    // Fallback: treat input itself as room code (if user pasted code or partial string)
    const match = trimmed.match(/[?&]room=([A-Za-z0-9_-]+)/i);
    if (match) return match[1].toUpperCase();

    // Clean alphanumeric code (avoid treating a bare domain without ?room= as a room code)
    if (trimmed.includes('http') || trimmed.includes('/')) {
      return null;
    }
    const clean = trimmed.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    return clean.length >= 2 ? clean : null;
  }

  disconnect() {
    this.connected = false;
    if (this._bcPingTimer) {
      clearInterval(this._bcPingTimer);
      this._bcPingTimer = null;
    }
    if (this.conn) {
      try { this.conn.close(); } catch (_) {}
      this.conn = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch (_) {}
      this.peer = null;
    }
    if (this.bc) {
      try { this.bc.close(); } catch (_) {}
      this.bc = null;
    }
    this.roomCode = null;
  }

  _emitStatus(stateStr, text) {
    if (typeof this.onStatusChange === 'function') {
      this.onStatusChange(stateStr, text);
    }
  }

  _handleIncoming(data) {
    if (!data || typeof data !== 'object') return;
    if (data.type === '__hello') {
      if (!this.connected) {
        this.connected = true;
        this._emitStatus('connected', '🟢 好友已成功連線！雙方按下「準備完成」即可開賽');
      }
      if (data.reply !== false) {
        this.send({ type: '__hello', reply: false });
      }
      return;
    }
    if (!this.connected) {
      this.connected = true;
      this._emitStatus('connected', '🟢 好友已成功連線！雙方按下「準備完成」即可開賽');
    }
    if (typeof this.onMessage === 'function') {
      this.onMessage(data);
    }
  }

  _setupBroadcastFallback(roomCode) {
    if (typeof BroadcastChannel === 'undefined') return;
    this.bc = new BroadcastChannel(`capy_rapid_race_${roomCode}`);
    this.bc.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || msg._sender === this.role) return;
      this._handleIncoming(msg);
    };
    // Announce presence across same-browser tabs immediately
    this.bc.postMessage({ type: '__hello', reply: true, _sender: this.role });
  }

  /** Host creates a room and generates a shareable link */
  hostRoom(customCode) {
    this.disconnect();
    const code = (customCode || ('CAPY' + Math.floor(1000 + Math.random() * 9000))).toUpperCase();
    this.roomCode = code;
    this.role = 'p1';
    this.connected = false;

    this._emitStatus('waiting', '🟡 正在建立連線房間...');
    this._setupBroadcastFallback(code);

    if (typeof window.Peer === 'undefined') {
      this._emitStatus('waiting', '🟡 房間已建立（同機分頁連線模式），等待好友開啟連結...');
      return this.getInviteUrl(code);
    }

    const peerId = `capy-rapid-race-v1-${code}`;
    this.peer = new window.Peer(peerId, {
      debug: 0,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          { urls: 'stun:stun2.l.google.com:19302' }
        ]
      }
    });

    this.peer.on('open', () => {
      if (!this.connected) {
        this._emitStatus('waiting', '🟡 房間已就緒！請複製連結傳給好友，等待對方輸入連結加入...');
      }
    });

    this.peer.on('connection', (conn) => {
      this.conn = conn;
      conn.on('open', () => {
        this.connected = true;
        this._emitStatus('connected', '🟢 好友已成功連線！雙方按下「準備完成」即可開賽');
        this.send({ type: '__hello', reply: false });
      });
      conn.on('data', (data) => this._handleIncoming(data));
      conn.on('close', () => {
        this.connected = false;
        this._emitStatus('disconnected', '🔴 好友連線已中斷，等待重新連入...');
      });
    });

    this.peer.on('error', (err) => {
      if (err && err.type === 'unavailable-id') {
        // Regenerate fresh room code if collision occurred
        const retryCode = 'CAPY' + Math.floor(1000 + Math.random() * 9000);
        this.hostRoom(retryCode);
      } else if (!this.connected) {
        this._emitStatus('waiting', '🟡 房間等待連線中（請將連結傳給好友）...');
      }
    });

    return this.getInviteUrl(code);
  }

  /** Guest joins a room by pasting/opening the host's link */
  joinByLinkOrCode(rawInput) {
    const code = CapyLinkNetwork.extractRoomCode(rawInput);
    if (!code) {
      this._emitStatus('error', '❌ 連結格式無效！請貼上包含 ?room=xxxx 的完整遊戲連結');
      return null;
    }

    this.disconnect();
    this.roomCode = code;
    this.role = 'p2';
    this.connected = false;

    this._emitStatus('connecting', `🟡 正在透過連結連線至房間 ${code}...`);
    this._setupBroadcastFallback(code);

    if (typeof window.Peer === 'undefined') {
      this._emitStatus('connecting', `🟡 正在連線至本機房間 ${code}...`);
      return code;
    }

    this.peer = new window.Peer({
      debug: 0,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          { urls: 'stun:stun2.l.google.com:19302' }
        ]
      }
    });

    this.peer.on('open', () => {
      const hostPeerId = `capy-rapid-race-v1-${code}`;
      const conn = this.peer.connect(hostPeerId, { reliable: true });
      this.conn = conn;

      conn.on('open', () => {
        this.connected = true;
        this._emitStatus('connected', '🟢 已成功連入好友房間！選好角色並按下「準備完成」吧！');
        this.send({ type: '__hello', reply: true });
      });

      conn.on('data', (data) => this._handleIncoming(data));

      conn.on('close', () => {
        this.connected = false;
        this._emitStatus('disconnected', '🔴 與房主的連線已中斷');
      });
    });

    this.peer.on('error', (err) => {
      if (!this.connected) {
        if (err && err.type === 'peer-unavailable') {
          this._emitStatus('error', `❌ 找不到房間 (${code})，請確認房主已產生連結並停留在選角畫面！`);
        } else {
          this._emitStatus('error', `⚠️ 連線發生問題 (${err ? err.type : 'unknown'})，請重新貼上連結再試一次`);
        }
      }
    });

    return code;
  }

  send(payload) {
    if (!payload) return;
    if (this.conn && this.conn.open) {
      try {
        this.conn.send(payload);
        return;
      } catch (_) {}
    }
    if (this.bc) {
      try {
        this.bc.postMessage(Object.assign({}, payload, { _sender: this.role }));
      } catch (_) {}
    }
  }
}

window.CapyLinkNetwork = CapyLinkNetwork;
window.capyNet = new CapyLinkNetwork();
