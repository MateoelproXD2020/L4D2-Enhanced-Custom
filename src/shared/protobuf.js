// Self-contained wire-format Protobuf decoder for L4D2Center API v2 responses
// Requires zero external libraries or site globals.

(function initL4D2Proto() {
  const decoder = new TextDecoder("utf-8");

  function readVarintBig(bytes, startOffset) {
    let value = 0n;
    let shift = 0n;
    let offset = startOffset;
    while (offset < bytes.length) {
      const byte = bytes[offset++];
      value |= BigInt(byte & 0x7f) << shift;
      if ((byte & 0x80) === 0) {
        return { value, offset };
      }
      shift += 7n;
      if (shift > 70n) {
        throw new Error("Protobuf varint overflow");
      }
    }
    throw new Error("Truncated protobuf varint");
  }

  function skipField(bytes, offset, wireType) {
    if (wireType === 0) {
      return readVarintBig(bytes, offset).offset;
    }
    if (wireType === 1) {
      return Math.min(offset + 8, bytes.length);
    }
    if (wireType === 2) {
      const lenRes = readVarintBig(bytes, offset);
      const len = Number(lenRes.value);
      return Math.min(lenRes.offset + Math.max(0, len), bytes.length);
    }
    if (wireType === 5) {
      return Math.min(offset + 4, bytes.length);
    }
    return bytes.length;
  }

  function readFields(bytes) {
    const fields = [];
    let offset = 0;
    while (offset < bytes.length) {
      const tagRes = readVarintBig(bytes, offset);
      const tag = Number(tagRes.value);
      offset = tagRes.offset;
      const fieldNumber = tag >>> 3;
      const wireType = tag & 0x07;
      if (fieldNumber === 0) break;

      if (wireType === 0) {
        const valRes = readVarintBig(bytes, offset);
        offset = valRes.offset;
        fields.push([fieldNumber, wireType, valRes.value]);
      } else if (wireType === 2) {
        const lenRes = readVarintBig(bytes, offset);
        const len = Number(lenRes.value);
        const start = lenRes.offset;
        const end = Math.min(start + Math.max(0, len), bytes.length);
        fields.push([fieldNumber, wireType, bytes.subarray(start, end)]);
        offset = end;
      } else if (wireType === 1) {
        const end = Math.min(offset + 8, bytes.length);
        fields.push([fieldNumber, wireType, bytes.subarray(offset, end)]);
        offset = end;
      } else if (wireType === 5) {
        const end = Math.min(offset + 4, bytes.length);
        fields.push([fieldNumber, wireType, bytes.subarray(offset, end)]);
        offset = end;
      } else {
        offset = skipField(bytes, offset, wireType);
        break;
      }
    }
    return fields;
  }

  function toInt32(bigVal) {
    return Number(BigInt.asIntN(32, bigVal));
  }

  function toInt64(bigVal) {
    return Number(BigInt.asIntN(64, bigVal));
  }

  function toBool(bigVal) {
    return bigVal !== 0n;
  }

  function toString(bytes) {
    return decoder.decode(bytes);
  }

  function decodeMapStringInt32(bytes) {
    let key = "";
    let value = 0;
    for (const [fn, wt, val] of readFields(bytes)) {
      if (fn === 1 && wt === 2) key = toString(val);
      else if (fn === 2 && wt === 0) value = toInt32(val);
    }
    return { key, value };
  }

  function decodeGameResult(bytes) {
    const res = {
      id: "",
      scoresA: 0,
      scoresB: 0,
      won: 0,
      mmrWon: 0,
      map: "",
      playersA: [],
      playersB: [],
      endReason: 0,
      config: "",
      queueType: 1,
    };

    for (const [fn, wt, val] of readFields(bytes)) {
      if (fn === 1 && wt === 2) res.id = toString(val);
      else if (fn === 2 && wt === 0) res.scoresA = toInt32(val);
      else if (fn === 3 && wt === 0) res.scoresB = toInt32(val);
      else if (fn === 4 && wt === 0) res.won = toInt32(val);
      else if (fn === 5 && wt === 0) res.mmrWon = toInt32(val);
      else if (fn === 6 && wt === 2) res.map = toString(val);
      else if (fn === 7 && wt === 2) res.playersA.push(decodePlayerInfo(val));
      else if (fn === 8 && wt === 2) res.playersB.push(decodePlayerInfo(val));
      else if (fn === 9 && wt === 0) res.endReason = toInt32(val);
      else if (fn === 10 && wt === 2) res.config = toString(val);
      else if (fn === 11 && wt === 0) res.queueType = toInt32(val);
    }
    return res;
  }

  function decodePlayerInfo(bytes) {
    const p = {
      steamId: "",
      avatarSmall: "",
      avatarBig: "",
      nickname: "",
      mmr: 0,
      isOnline: false,
      isInGame: false,
      isInQueue: false,
      mmrGrade: 0,
      partyCode: "",
      partyMembersCount: 0,
      myParty: [],
      postGame: null,
      casualMmr: 0,
      casualMmrGrade: 0,
      partyQueueType: 0,
      queueType: 0,
      isMuted: false,
    };

    for (const [fn, wt, val] of readFields(bytes)) {
      if (fn === 2 && wt === 2) p.steamId = toString(val);
      else if (fn === 3 && wt === 2) p.avatarSmall = toString(val);
      else if (fn === 4 && wt === 2) p.avatarBig = toString(val);
      else if (fn === 5 && wt === 2) p.nickname = toString(val);
      else if (fn === 6 && wt === 0) p.mmr = toInt32(val);
      else if (fn === 15 && wt === 0) p.isOnline = toBool(val);
      else if (fn === 17 && wt === 0) p.isInGame = toBool(val);
      else if (fn === 18 && wt === 0) p.isInQueue = toBool(val);
      else if (fn === 19 && wt === 0) p.mmrGrade = toInt32(val);
      else if (fn === 22 && wt === 2) p.partyCode = toString(val);
      else if (fn === 23 && wt === 0) p.partyMembersCount = toInt32(val);
      else if (fn === 32 && wt === 2) p.myParty.push(decodePlayerInfo(val));
      else if (fn === 36 && wt === 2) p.postGame = decodeGameResult(val);
      else if (fn === 54 && wt === 0) p.casualMmr = toInt32(val);
      else if (fn === 56 && wt === 0) p.casualMmrGrade = toInt32(val);
      else if (fn === 57 && wt === 0) p.partyQueueType = toInt32(val);
      else if (fn === 58 && wt === 0) p.queueType = toInt32(val);
      else if (fn === 66 && wt === 0) p.isMuted = toBool(val);
    }
    return p;
  }

  function decodePlayerList(bytes) {
    const out = {
      success: false,
      authorized: false,
      me: null,
      count: {},
      list: [],
      lowIndex: 0,
      highIndex: 0,
      totalPlayers: 0,
      csrfValid: false,
    };

    for (const [fn, wt, val] of readFields(bytes)) {
      if (fn === 1 && wt === 0) out.success = toBool(val);
      else if (fn === 2 && wt === 0) out.authorized = toBool(val);
      else if (fn === 3 && wt === 2) out.me = decodePlayerInfo(val);
      else if (fn === 4 && wt === 2) {
        const entry = decodeMapStringInt32(val);
        if (entry.key) out.count[entry.key] = entry.value;
      } else if (fn === 5 && wt === 2) out.list.push(decodePlayerInfo(val));
      else if (fn === 6 && wt === 0) out.lowIndex = toInt32(val);
      else if (fn === 7 && wt === 0) out.highIndex = toInt32(val);
      else if (fn === 8 && wt === 0) out.totalPlayers = toInt32(val);
      else if (fn === 10 && wt === 0) out.csrfValid = toBool(val);
    }
    return out;
  }

  function decodeGameLogRecord(bytes) {
    const g = {
      id: "",
      valid: true,
      createdAt: 0,
      endedAt: 0,
      endReason: 0,
      playersA: [],
      playersB: [],
      teamAScores: 0,
      teamBScores: 0,
      config: "",
      campaignName: "",
      serverInfo: "",
      queueType: 1,
    };

    for (const [fn, wt, val] of readFields(bytes)) {
      if (fn === 1 && wt === 2) g.id = toString(val);
      else if (fn === 2 && wt === 0) g.valid = toBool(val);
      else if (fn === 3 && wt === 0) g.createdAt = toInt64(val);
      else if (fn === 4 && wt === 0) g.endedAt = toInt64(val);
      else if (fn === 5 && wt === 0) g.endReason = toInt32(val);
      else if (fn === 6 && wt === 2) g.playersA.push(decodePlayerInfo(val));
      else if (fn === 7 && wt === 2) g.playersB.push(decodePlayerInfo(val));
      else if (fn === 8 && wt === 0) g.teamAScores = toInt32(val);
      else if (fn === 9 && wt === 0) g.teamBScores = toInt32(val);
      else if (fn === 10 && wt === 2) g.config = toString(val);
      else if (fn === 11 && wt === 2) g.campaignName = toString(val);
      else if (fn === 12 && wt === 2) g.serverInfo = toString(val);
      else if (fn === 14 && wt === 0) g.queueType = toInt32(val);
    }
    return g;
  }

  function decodeGameHistory(bytes) {
    const hist = { count: 0, history: [] };
    for (const [fn, wt, val] of readFields(bytes)) {
      if (fn === 1 && wt === 0) hist.count = toInt32(val);
      else if (fn === 2 && wt === 2) hist.history.push(decodeGameLogRecord(val));
    }
    return hist;
  }

  function decodePlayerProfile(bytes) {
    const prof = {
      success: false,
      error: "",
      errorCode: "",
      access: false,
      player: null,
      games: { count: 0, history: [] },
      isMine: false,
    };

    for (const [fn, wt, val] of readFields(bytes)) {
      if (fn === 1 && wt === 0) prof.success = toBool(val);
      else if (fn === 2 && wt === 2) prof.error = toString(val);
      else if (fn === 3 && wt === 2) prof.errorCode = toString(val);
      else if (fn === 4 && wt === 0) prof.access = toBool(val);
      else if (fn === 5 && wt === 2) prof.player = decodePlayerInfo(val);
      else if (fn === 6 && wt === 2) prof.games = decodeGameHistory(val);
      else if (fn === 7 && wt === 0) prof.isMine = toBool(val);
    }
    return prof;
  }

  function decodeAntiCheatToken(bytes) {
    const out = { success: false, error: "", token: "" };
    for (const [fn, wt, val] of readFields(bytes)) {
      if (fn === 1 && wt === 0) out.success = toBool(val);
      else if (fn === 2 && wt === 2) out.error = toString(val);
      else if (fn === 3 && wt === 2) out.token = toString(val);
    }
    return out;
  }

  window.L4D2Proto = {
    decodePlayerList,
    decodePlayerProfile,
    decodeAntiCheatToken,
  };
})();
