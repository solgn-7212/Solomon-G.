import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCheck,
  ChevronDown,
  Copy,
  Forward,
  LogOut,
  MessageSquare,
  Pencil,
  Pin,
  Plus,
  Reply,
  Search,
  Send,
  Smile,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  CLASS_LEVEL_LABELS,
  normalizeClassLevel,
} from '../../data/educationCurriculum';
import {
  createStudentGroupChatRoom,
  deleteStudentChatGroup,
  deleteStudentChatMessage,
  editStudentChatMessage,
  leaveStudentChatGroup,
  openOrCreateDirectStudentChatRoom,
  pinStudentChatMessage,
  sendStudentChatMessage,
  subscribeStudentChatMessages,
  subscribeStudentDirectRooms,
  subscribeStudentGroupRooms,
  toggleStudentChatReaction,
  updateStudentChatGroupMembers,
} from '../../services/firestoreService';
import {
  ClassLevelKey,
  StudentChatMessage,
  StudentChatRoom,
  StudentDirectoryEntry,
  StudentSession,
} from '../../types';
import { formatFirestoreUserError } from '../../utils/validation';

interface StudentChatPanelProps {
  studentSession: StudentSession;
  studentDirectory: StudentDirectoryEntry[];
  groupRoomsProp?: StudentChatRoom[];
  directRoomsProp?: StudentChatRoom[];
  chatReadMap?: Record<string, number>;
  onMarkRoomRead?: (roomId: string, atMs?: number) => void;
}

type RoomFilterTab = 'all' | 'group' | 'direct';

const QUICK_REACTIONS = ['🙏', '❤️', '👍', '👏', '✨'] as const;
const COMPOSER_EMOJIS = ['🙏', '✝️', '❤️', '😊', '👍', '👏', '📚', '🎵', '🕯️', '✨'] as const;

function getMessageMs(ts: unknown, id?: string): number {
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  } else if (ts && typeof ts === 'object' && 'toMillis' in ts) {
    try {
      const ms = (ts as { toMillis: () => number }).toMillis();
      if (ms > 0) return ms;
    } catch {
      // Ignore invalid timestamp
    }
  }
  if (id) {
    const match = /^msg_([0-9]{10,15})_/.exec(id);
    if (match) return Number(match[1]);
  }
  return 0;
}

function formatMessageTime(ts: unknown, id?: string): string {
  const ms = getMessageMs(ts, id);
  if (!ms) return '';
  try {
    return new Intl.DateTimeFormat('am-ET', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
}

function getDayKey(ms: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function formatDayDividerLabel(ms: number): string {
  if (!ms) return 'ዛሬ';
  const d = new Date(ms);
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  const yesterdayKey = `${y.getFullYear()}-${y.getMonth() + 1}-${y.getDate()}`;
  const targetKey = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  if (targetKey === todayKey) return 'ዛሬ';
  if (targetKey === yesterdayKey) return 'ትናንት';
  try {
    return new Intl.DateTimeFormat('am-ET', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(d);
  } catch {
    return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  }
}

function formatPreviewTime(ms: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function StudentChatPanel({
  studentSession,
  studentDirectory,
  groupRoomsProp,
  directRoomsProp,
  chatReadMap = {},
  onMarkRoomRead,
}: StudentChatPanelProps) {
  const myClassLevel = normalizeClassLevel(studentSession.ageGroup);
  const hasLiftedRooms = groupRoomsProp !== undefined && directRoomsProp !== undefined;

  const [localGroupRooms, setLocalGroupRooms] = useState<StudentChatRoom[]>([]);
  const [localDirectRooms, setLocalDirectRooms] = useState<StudentChatRoom[]>([]);
  const groupRooms = hasLiftedRooms ? groupRoomsProp! : localGroupRooms;
  const directRooms = hasLiftedRooms ? directRoomsProp! : localDirectRooms;

  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [messages, setMessages] = useState<StudentChatMessage[]>([]);
  const [messageLimit, setMessageLimit] = useState<number>(600);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [mobileShowThread, setMobileShowThread] = useState(false);

  const [roomFilter, setRoomFilter] = useState<RoomFilterTab>('all');
  const [roomSearch, setRoomSearch] = useState('');

  // Drafts preserved per room (Telegram style)
  const [draftsByRoom, setDraftsByRoom] = useState<Record<string, string>>({});
  const [replyTo, setReplyTo] = useState<StudentChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<StudentChatMessage | null>(null);
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Telegram-style interactive message states
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [confirmDeleteMsgId, setConfirmDeleteMsgId] = useState<string | null>(null);
  const [activeReactionPickerMsgId, setActiveReactionPickerMsgId] = useState<string | null>(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  // In-chat Search
  const [threadSearchOpen, setThreadSearchOpen] = useState(false);
  const [threadSearchQuery, setThreadSearchQuery] = useState('');
  const [threadSearchCursor, setThreadSearchCursor] = useState(0);

  // Forward Modal
  const [forwardingMsg, setForwardingMsg] = useState<StudentChatMessage | null>(null);
  const [forwardSendingRoomId, setForwardSendingRoomId] = useState<string | null>(null);

  // New Direct Chat picker modal
  const [directPickerOpen, setDirectPickerOpen] = useState(false);
  const [peerSearch, setPeerSearch] = useState('');
  const [peerClassFilter, setPeerClassFilter] = useState<'all' | ClassLevelKey>('all');
  const [openingDirectUid, setOpeningDirectUid] = useState<string | null>(null);

  // New Group Chat modal
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [newGroupTitle, setNewGroupTitle] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [newGroupMode, setNewGroupMode] = useState<'my_class' | 'all_school' | 'invite_only'>('my_class');
  const [newGroupMemberUids, setNewGroupMemberUids] = useState<string[]>([]);
  const [newGroupMemberSearch, setNewGroupMemberSearch] = useState('');
  const [creatingGroup, setCreatingGroup] = useState(false);

  // Group Info / Members Drawer
  const [membersDrawerOpen, setMembersDrawerOpen] = useState(false);
  const [memberManageSearch, setMemberManageSearch] = useState('');
  const [savingMembers, setSavingMembers] = useState(false);
  const [editGroupTitle, setEditGroupTitle] = useState('');
  const [editGroupDesc, setEditGroupDesc] = useState('');
  const [confirmGroupAction, setConfirmGroupAction] = useState<'delete' | 'leave' | null>(null);

  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const messageElRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const shouldStickBottomRef = useRef(true);

  const composerText = selectedRoomId ? draftsByRoom[selectedRoomId] || '' : '';
  const setComposerText = (val: string) => {
    if (!selectedRoomId) return;
    setDraftsByRoom((prev) => ({ ...prev, [selectedRoomId]: val }));
  };

  const approvedClassmates = useMemo(() => {
    return studentDirectory
      .filter((s) => s.status === 'approved' && (s.studentUid || s.id) !== studentSession.uid)
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [studentDirectory, studentSession.uid]);

  const directoryByUid = useMemo(() => {
    const map = new Map<string, StudentDirectoryEntry>();
    for (const entry of studentDirectory) {
      map.set(entry.studentUid || entry.id, entry);
    }
    return map;
  }, [studentDirectory]);

  // Only subscribe locally if rooms weren't lifted from App.tsx
  useEffect(() => {
    if (hasLiftedRooms) return;
    const unsubGroup = subscribeStudentGroupRooms(
      studentSession.uid,
      myClassLevel,
      setLocalGroupRooms,
      (err) => {
        setChatError(formatFirestoreUserError(err, 'የቡድን ውይይቶችን መጫን አልተቻለም።'));
      }
    );

    const unsubDirect = subscribeStudentDirectRooms(
      studentSession.uid,
      setLocalDirectRooms,
      (err) => {
        setChatError(formatFirestoreUserError(err, 'የግል ውይይቶችን መጫን አልተቻለም።'));
      }
    );

    return () => {
      unsubGroup();
      unsubDirect();
    };
  }, [hasLiftedRooms, studentSession.uid, myClassLevel]);

  const allRooms = useMemo(() => {
    const merged = [...groupRooms, ...directRooms];
    return merged.sort((a, b) => {
      const aIsBuiltInDefault =
        a.id.startsWith('grp_class_') || a.id === 'grp_all_students';
      const bIsBuiltInDefault =
        b.id.startsWith('grp_class_') || b.id === 'grp_all_students';
      const aActivity =
        a.lastMessageText || !aIsBuiltInDefault ? a.lastMessageAtMs || 0 : 0;
      const bActivity =
        b.lastMessageText || !bIsBuiltInDefault ? b.lastMessageAtMs || 0 : 0;
      if (aActivity !== bActivity) return bActivity - aActivity;
      if (a.id === `grp_class_${myClassLevel}`) return -1;
      if (b.id === `grp_class_${myClassLevel}`) return 1;
      if (a.id === 'grp_all_students') return -1;
      if (b.id === 'grp_all_students') return 1;
      return (b.lastMessageAtMs || 0) - (a.lastMessageAtMs || 0);
    });
  }, [groupRooms, directRooms, myClassLevel]);

  useEffect(() => {
    if (allRooms.length === 0) return;
    if (!selectedRoomId || !allRooms.some((r) => r.id === selectedRoomId)) {
      const preferred =
        allRooms.find((r) => r.id === `grp_class_${myClassLevel}`) ||
        allRooms.find((r) => r.id === 'grp_all_students') ||
        allRooms[0];
      if (preferred) {
        setSelectedRoomId(preferred.id);
      }
    }
  }, [allRooms, selectedRoomId, myClassLevel]);

  const selectedRoom = useMemo(
    () => allRooms.find((r) => r.id === selectedRoomId) || null,
    [allRooms, selectedRoomId]
  );

  // Reset per-room transient UI when switching rooms
  useEffect(() => {
    setReplyTo(null);
    setEditingMsg(null);
    setMembersDrawerOpen(false);
    setConfirmGroupAction(null);
    setConfirmDeleteMsgId(null);
    setActiveReactionPickerMsgId(null);
    setEmojiPickerOpen(false);
    setThreadSearchOpen(false);
    setThreadSearchQuery('');
    setMessageLimit(600);
    shouldStickBottomRef.current = true;
    setShowScrollBottom(false);
  }, [selectedRoom?.id]);

  // Sync editGroupTitle/Desc when drawer opens or room changes
  useEffect(() => {
    if (!selectedRoom) return;
    setEditGroupTitle(selectedRoom.title);
    setEditGroupDesc(selectedRoom.description || '');
  }, [selectedRoom?.id, selectedRoom?.title, selectedRoom?.description]);

  // Subscribe to messages for the active room
  useEffect(() => {
    if (!selectedRoom) {
      setMessages([]);
      return;
    }
    setLoadingMessages(true);
    const unsub = subscribeStudentChatMessages(
      selectedRoom.id,
      (items) => {
        setMessages(items);
        setLoadingMessages(false);
      },
      (err) => {
        setLoadingMessages(false);
        setChatError(formatFirestoreUserError(err, 'መልዕክቶችን መጫን አልተቻለም።'));
      },
      messageLimit
    );
    return () => unsub();
  }, [selectedRoom?.id, messageLimit]);

  // Mark selected room read whenever messages load or new room messages arrive
  useEffect(() => {
    if (!selectedRoom || !onMarkRoomRead) return;
    const latestMs = Math.max(
      selectedRoom.lastMessageAtMs || 0,
      messages.length > 0
        ? getMessageMs(
            messages[messages.length - 1].createdAt,
            messages[messages.length - 1].id
          )
        : 0
    );
    if (latestMs > (chatReadMap[selectedRoom.id] || 0)) {
      onMarkRoomRead(selectedRoom.id, latestMs);
    }
  }, [selectedRoom?.id, selectedRoom?.lastMessageAtMs, messages.length, chatReadMap, onMarkRoomRead]);

  // Auto-scroll inside the inner message feed ONLY when appropriate
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    if (shouldStickBottomRef.current) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    }
  }, [messages.length, selectedRoom?.id]);

  const handleFeedScroll = () => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distFromBottom < 140;
    shouldStickBottomRef.current = nearBottom;
    setShowScrollBottom(distFromBottom > 180);
  };

  const scrollToMessageById = (msgId: string) => {
    const el = messageElRefs.current[msgId];
    if (!el) {
      setChatError('የተጠቀሰው መልዕክት በአሁኑ ዝርዝር ውስጥ አልተገኘም።');
      return;
    }
    shouldStickBottomRef.current = false;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMsgId(msgId);
    window.setTimeout(() => {
      setHighlightedMsgId((cur) => (cur === msgId ? null : cur));
    }, 1800);
  };

  // In-chat search matches
  const searchMatchIds = useMemo(() => {
    const q = threadSearchQuery.trim().toLowerCase();
    if (!threadSearchOpen || !q) return [];
    return messages
      .filter(
        (m) =>
          m.text.toLowerCase().includes(q) ||
          m.senderName.toLowerCase().includes(q)
      )
      .map((m) => m.id);
  }, [messages, threadSearchOpen, threadSearchQuery]);

  useEffect(() => {
    if (searchMatchIds.length === 0) {
      setThreadSearchCursor(0);
      return;
    }
    const idx = searchMatchIds.length - 1;
    setThreadSearchCursor(idx);
    scrollToMessageById(searchMatchIds[idx]);
  }, [threadSearchQuery, searchMatchIds.length]);

  const stepThreadSearch = (dir: -1 | 1) => {
    if (searchMatchIds.length === 0) return;
    const nextIdx =
      (threadSearchCursor + dir + searchMatchIds.length) % searchMatchIds.length;
    setThreadSearchCursor(nextIdx);
    scrollToMessageById(searchMatchIds[nextIdx]);
  };

  const getRoomDisplayMeta = (room: StudentChatRoom) => {
    if (room.roomType === 'direct') {
      const peerUid =
        room.member1Uid === studentSession.uid ? room.member2Uid : room.member1Uid;
      const peerDir = directoryByUid.get(peerUid);
      const displayName =
        peerDir?.fullName || room.participantNames?.[peerUid] || 'ተማሪ';
      const classLabel = peerDir
        ? CLASS_LEVEL_LABELS[normalizeClassLevel(peerDir.classLevel)]
        : 'የግል ውይይት';
      return {
        title: displayName,
        subtitle: classLabel,
        peerUid,
        peerDir,
      };
    }
    const scopeLabel =
      room.classScope === 'all'
        ? 'ሁሉም ተማሪዎች'
        : CLASS_LEVEL_LABELS[normalizeClassLevel(room.classScope)];
    const accessLabel = room.isOpenToClass
      ? scopeLabel
      : `${scopeLabel} · የተመረጡ አባላት (${Math.max(1, room.participantUids?.length || 1)})`;
    return {
      title: room.title,
      subtitle: accessLabel,
      peerUid: '',
      peerDir: undefined,
    };
  };

  const filteredRooms = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    return allRooms.filter((r) => {
      if (roomFilter !== 'all' && r.roomType !== roomFilter) return false;
      if (!q) return true;
      const meta = getRoomDisplayMeta(r);
      return (
        meta.title.toLowerCase().includes(q) ||
        meta.subtitle.toLowerCase().includes(q) ||
        (r.lastMessageText || '').toLowerCase().includes(q)
      );
    });
  }, [allRooms, roomFilter, roomSearch, directoryByUid, studentSession.uid]);

  const filteredPeers = useMemo(() => {
    const q = peerSearch.trim().toLowerCase();
    return approvedClassmates.filter((s) => {
      if (peerClassFilter !== 'all' && normalizeClassLevel(s.classLevel) !== peerClassFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        (s.baptismalName || '').toLowerCase().includes(q)
      );
    });
  }, [approvedClassmates, peerSearch, peerClassFilter]);

  const filteredGroupCandidates = useMemo(() => {
    const q = newGroupMemberSearch.trim().toLowerCase();
    return approvedClassmates.filter((s) => {
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        (s.baptismalName || '').toLowerCase().includes(q)
      );
    });
  }, [approvedClassmates, newGroupMemberSearch]);

  const handleSelectRoom = (roomId: string) => {
    setSelectedRoomId(roomId);
    setMobileShowThread(true);
    setChatError(null);
    const room = allRooms.find((r) => r.id === roomId);
    onMarkRoomRead?.(roomId, room?.lastMessageAtMs || Date.now());
  };

  const handleOpenDirectWithPeer = async (peer: StudentDirectoryEntry) => {
    setChatError(null);
    setOpeningDirectUid(peer.studentUid || peer.id);
    try {
      const room = await openOrCreateDirectStudentChatRoom(studentSession, {
        ...peer,
        studentUid: peer.studentUid || peer.id,
      });
      setDirectPickerOpen(false);
      setPeerSearch('');
      setRoomFilter('all');
      setSelectedRoomId(room.id);
      setMobileShowThread(true);
      onMarkRoomRead?.(room.id, room.lastMessageAtMs || Date.now());
    } catch (err) {
      setChatError(formatFirestoreUserError(err, 'የግል ውይይቱን መክፈት አልተቻለም።'));
    } finally {
      setOpeningDirectUid(null);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setChatError(null);
    setCreatingGroup(true);
    try {
      const isInviteOnly = newGroupMode === 'invite_only';
      const classScope: 'all' | ClassLevelKey =
        newGroupMode === 'all_school' ? 'all' : myClassLevel;

      const participantNames: Record<string, string> = {
        [studentSession.uid]: studentSession.fullName,
      };
      const cleanMembers = isInviteOnly ? newGroupMemberUids : [];
      for (const uid of cleanMembers) {
        const entry = directoryByUid.get(uid);
        if (entry) participantNames[uid] = entry.fullName;
      }

      const created = await createStudentGroupChatRoom({
        title: newGroupTitle,
        description: newGroupDesc,
        classScope,
        isOpenToClass: !isInviteOnly,
        participantUids: [studentSession.uid, ...cleanMembers],
        participantNames,
        creator: studentSession,
      });

      setCreateGroupOpen(false);
      setNewGroupTitle('');
      setNewGroupDesc('');
      setNewGroupMemberUids([]);
      setNewGroupMemberSearch('');
      setSelectedRoomId(created.id);
      setMobileShowThread(true);
      onMarkRoomRead?.(created.id, Date.now());
    } catch (err) {
      setChatError(formatFirestoreUserError(err, 'የውይይት ቡድኑን መፍጠር አልተቻለም።'));
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleSendOrSaveEdit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedRoom || sending) return;
    const trimmed = composerText.trim();
    if (!trimmed) return;

    setChatError(null);
    setSending(true);
    try {
      if (editingMsg) {
        const isLatest =
          messages.length > 0 && messages[messages.length - 1].id === editingMsg.id;
        await editStudentChatMessage({
          messageId: editingMsg.id,
          roomId: selectedRoom.id,
          text: trimmed,
          isLatestRoomMessage: isLatest,
          senderUid: studentSession.uid,
          senderName: studentSession.fullName,
        });
        setEditingMsg(null);
        setComposerText('');
      } else {
        shouldStickBottomRef.current = true;
        await sendStudentChatMessage({
          room: selectedRoom,
          sender: studentSession,
          text: trimmed,
          replyTo,
        });
        setComposerText('');
        setReplyTo(null);
        onMarkRoomRead?.(selectedRoom.id, Date.now());
      }
      setEmojiPickerOpen(false);
    } catch (err) {
      setChatError(formatFirestoreUserError(err, 'መልዕክቱን መላክ አልተቻለም።'));
    } finally {
      setSending(false);
    }
  };

  const handleStartEditMessage = (msg: StudentChatMessage) => {
    setReplyTo(null);
    setEditingMsg(msg);
    setComposerText(msg.text);
    composerInputRef.current?.focus();
  };

  const handleCancelEdit = () => {
    setEditingMsg(null);
    setComposerText('');
  };

  const handleDeleteMessage = async (msg: StudentChatMessage) => {
    if (!selectedRoom) return;
    setChatError(null);
    try {
      const idx = messages.findIndex((m) => m.id === msg.id);
      const isLatest = idx === messages.length - 1;
      const previousMessage = idx > 0 ? messages[idx - 1] : null;
      const wasPinned = selectedRoom.pinnedMessageId === msg.id;
      await deleteStudentChatMessage(msg.id, {
        roomId: selectedRoom.id,
        isLatestRoomMessage: isLatest,
        previousMessage,
        wasPinned,
      });
      setConfirmDeleteMsgId(null);
      if (editingMsg?.id === msg.id) {
        setEditingMsg(null);
        setComposerText('');
      }
      if (replyTo?.id === msg.id) {
        setReplyTo(null);
      }
    } catch (err) {
      setChatError(formatFirestoreUserError(err, 'መልዕክቱን ማጥፋት አልተቻለም።'));
    }
  };

  const handleToggleReaction = async (msg: StudentChatMessage, emoji: string) => {
    setActiveReactionPickerMsgId(null);
    try {
      await toggleStudentChatReaction({
        messageId: msg.id,
        emoji,
        studentUid: studentSession.uid,
      });
    } catch (err) {
      setChatError(formatFirestoreUserError(err, 'ምላሽ (Reaction) መጨመር አልተቻለም።'));
    }
  };

  const handlePinOrUnpin = async (msg: StudentChatMessage | null) => {
    if (!selectedRoom) return;
    setChatError(null);
    try {
      await pinStudentChatMessage({
        roomId: selectedRoom.id,
        message: msg,
      });
    } catch (err) {
      setChatError(formatFirestoreUserError(err, 'መልዕክቱን መሰካት አልተቻለም።'));
    }
  };

  const handleForwardToRoom = async (targetRoom: StudentChatRoom) => {
    if (!forwardingMsg || forwardSendingRoomId) return;
    setForwardSendingRoomId(targetRoom.id);
    setChatError(null);
    try {
      await sendStudentChatMessage({
        room: targetRoom,
        sender: studentSession,
        text: forwardingMsg.text,
        forwardedFromName: forwardingMsg.forwardedFromName || forwardingMsg.senderName,
      });
      setForwardingMsg(null);
      setSelectedRoomId(targetRoom.id);
      setMobileShowThread(true);
      onMarkRoomRead?.(targetRoom.id, Date.now());
    } catch (err) {
      setChatError(formatFirestoreUserError(err, 'መልዕክቱን ማጋራት አልተቻለም።'));
    } finally {
      setForwardSendingRoomId(null);
    }
  };

  const handleCopyMessage = async (msg: StudentChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedMsgId(msg.id);
      window.setTimeout(() => {
        setCopiedMsgId((cur) => (cur === msg.id ? null : cur));
      }, 1800);
    } catch {
      setCopiedMsgId(null);
    }
  };

  const handleToggleExistingGroupMember = async (memberUid: string, memberName: string) => {
    if (!selectedRoom || selectedRoom.roomType !== 'group' || savingMembers) return;
    if (memberUid === selectedRoom.createdByUid) return;

    setSavingMembers(true);
    setChatError(null);
    try {
      const currentUids = Array.isArray(selectedRoom.participantUids)
        ? selectedRoom.participantUids
        : [];
      const exists = currentUids.includes(memberUid);
      const nextUids = exists
        ? currentUids.filter((u) => u !== memberUid)
        : [...currentUids, memberUid];
      const nextNames: Record<string, string> = {
        ...(selectedRoom.participantNames || {}),
      };
      if (exists) {
        delete nextNames[memberUid];
      } else {
        nextNames[memberUid] = memberName;
      }
      await updateStudentChatGroupMembers({
        roomId: selectedRoom.id,
        participantUids: nextUids,
        participantNames: nextNames,
      });
    } catch (err) {
      setChatError(formatFirestoreUserError(err, 'የቡድን አባላትን ማስተካከል አልተቻለም።'));
    } finally {
      setSavingMembers(false);
    }
  };

  const handleSaveGroupDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom || selectedRoom.roomType !== 'group' || savingMembers) return;
    setSavingMembers(true);
    setChatError(null);
    try {
      await updateStudentChatGroupMembers({
        roomId: selectedRoom.id,
        participantUids: selectedRoom.participantUids || [selectedRoom.createdByUid],
        participantNames: selectedRoom.participantNames || {},
        title: editGroupTitle,
        description: editGroupDesc,
      });
    } catch (err) {
      setChatError(formatFirestoreUserError(err, 'የቡድኑን መረጃ ማስተካከል አልተቻለም።'));
    } finally {
      setSavingMembers(false);
    }
  };

  const handleDeleteOrLeaveGroup = async () => {
    if (!selectedRoom || selectedRoom.roomType !== 'group' || savingMembers) return;
    setSavingMembers(true);
    setChatError(null);
    try {
      if (confirmGroupAction === 'delete') {
        await deleteStudentChatGroup(selectedRoom.id);
      } else if (confirmGroupAction === 'leave') {
        await leaveStudentChatGroup({
          room: selectedRoom,
          studentUid: studentSession.uid,
        });
      }
      setMembersDrawerOpen(false);
      setConfirmGroupAction(null);
      setSelectedRoomId('');
      setMobileShowThread(false);
    } catch (err) {
      setChatError(formatFirestoreUserError(err, 'ተግባሩን ማከናወን አልተቻለም።'));
    } finally {
      setSavingMembers(false);
    }
  };

  const selectedMeta = selectedRoom ? getRoomDisplayMeta(selectedRoom) : null;
  const isCustomGroup = Boolean(
    selectedRoom &&
      selectedRoom.roomType === 'group' &&
      selectedRoom.id.startsWith('grp_c_')
  );
  const isGroupCreator = Boolean(
    selectedRoom &&
      selectedRoom.roomType === 'group' &&
      selectedRoom.createdByUid === studentSession.uid
  );
  const canManageGroupMembers = Boolean(
    isCustomGroup && isGroupCreator && !selectedRoom?.isOpenToClass
  );
  const canLeaveInviteGroup = Boolean(
    isCustomGroup &&
      !selectedRoom?.isOpenToClass &&
      !isGroupCreator &&
      selectedRoom?.participantUids?.includes(studentSession.uid)
  );
  const canPinMessages = Boolean(
    selectedRoom &&
      (selectedRoom.roomType === 'direct' ||
        selectedRoom.isOpenToClass ||
        isGroupCreator ||
        selectedRoom.participantUids?.includes(studentSession.uid))
  );

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FBF4E2] border border-[#DFCFAF] rounded-lg px-4 py-3.5">
        <div>
          <p className="text-[11px] font-bold text-[#8B1E1E]">
            ❖ የተማሪዎች እርስ በርስ መወያያ መድረክ ❖
          </p>
          <h3 className="text-base sm:text-lg font-bold text-[#0B53A6]">
            የቡድን እና የግል ውይይት (Group &amp; Individual Chat)
          </h3>
          <p className="text-xs text-[#5C4E3D] mt-0.5">
            {studentSession.fullName} · {CLASS_LEVEL_LABELS[myClassLevel]} ·{' '}
            {approvedClassmates.length} የጸደቁ የትምህርት ቤቱ ተማሪዎች
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDirectPickerOpen(true);
              setChatError(null);
            }}
            className="px-3.5 py-2 text-xs font-semibold bg-[#FFFDF7] border border-[#C9973E] text-[#1F1915] rounded-md hover:bg-[#FDF1D6] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#0B53A6]" />
            <span>የግል ውይይት ጀምር</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCreateGroupOpen(true);
              setChatError(null);
            }}
            className="px-3.5 py-2 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>አዲስ ቡድን ፍጠር</span>
          </button>
        </div>
      </div>

      {chatError && (
        <div
          role="alert"
          className="bg-[#FDF2F2] border border-[#8B1E1E]/40 text-[#8B1E1E] rounded-md px-4 py-2.5 text-xs flex items-center justify-between gap-2"
        >
          <span>{chatError}</span>
          <button
            type="button"
            onClick={() => setChatError(null)}
            className="text-xs font-bold hover:underline cursor-pointer"
          >
            ዝጋ
          </button>
        </div>
      )}

      {/* Main Split Chat Container (strict grid-rows-[minmax(0,1fr)] keeps composer visible) */}
      <div className="border border-[#DFCFAF] rounded-lg bg-[#FFFDF7] overflow-hidden grid grid-cols-1 grid-rows-[minmax(0,1fr)] lg:grid-cols-12 h-[580px] sm:h-[650px]">
        {/* Left Sidebar: Rooms List */}
        <div
          className={`lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#DFCFAF] bg-[#FBF4E2]/45 flex flex-col h-full min-h-0 ${
            mobileShowThread ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Filter Tabs + Search */}
          <div className="p-3 border-b border-[#DFCFAF] space-y-2.5 bg-[#FBF4E2]/80 shrink-0">
            <div className="grid grid-cols-3 gap-1 bg-[#FFFDF7] p-1 rounded-md border border-[#DFCFAF]">
              {(
                [
                  { id: 'all', label: `ሁሉም (${allRooms.length})` },
                  { id: 'group', label: `ቡድኖች (${groupRooms.length})` },
                  { id: 'direct', label: `የግል (${directRooms.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRoomFilter(tab.id)}
                  className={`py-1.5 px-2 text-[11px] font-semibold rounded transition-colors cursor-pointer truncate ${
                    roomFilter === tab.id
                      ? 'bg-[#0B53A6] text-white'
                      : 'text-[#4A3E31] hover:bg-[#F3E7C9]/60'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#7D6C57] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={roomSearch}
                onChange={(e) => setRoomSearch(e.target.value)}
                placeholder="ቡድን ወይም ተማሪ ፈልግ..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] focus:outline-none focus:border-[#0B53A6]"
              />
            </div>
          </div>

          {/* Room Items */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#DFCFAF]">
            {filteredRooms.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <MessageSquare className="w-7 h-7 text-[#0B53A6]/40 mx-auto" />
                <p className="text-xs font-medium text-[#4A3E31]">
                  ምንም የውይይት መድረክ አልተገኘም።
                </p>
                {roomFilter === 'direct' && (
                  <button
                    type="button"
                    onClick={() => setDirectPickerOpen(true)}
                    className="text-xs font-semibold text-[#0B53A6] hover:underline cursor-pointer"
                  >
                    + ከተማሪ ጋር የግል ውይይት ጀምር
                  </button>
                )}
              </div>
            ) : (
              filteredRooms.map((room) => {
                const isActive = selectedRoom?.id === room.id;
                const meta = getRoomDisplayMeta(room);
                const draftText = (draftsByRoom[room.id] || '').trim();
                const isUnread =
                  !isActive &&
                  Boolean(room.lastMessageText) &&
                  room.lastMessageAtMs > (chatReadMap[room.id] || 0) &&
                  room.lastMessageSenderUid !== studentSession.uid;

                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => handleSelectRoom(room.id)}
                    className={`w-full text-left px-3.5 py-3 transition-colors flex items-start gap-2.5 cursor-pointer ${
                      isActive
                        ? 'bg-[#0B53A6] text-white'
                        : 'hover:bg-[#F3E7C9]/70 text-[#1F1915]'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold border ${
                        isActive
                          ? 'bg-white/15 border-white/30 text-white'
                          : room.roomType === 'group'
                          ? 'bg-[#FFFDF7] border-[#C9973E]/60 text-[#8B1E1E]'
                          : 'bg-[#FFFDF7] border-[#0B53A6]/40 text-[#0B53A6]'
                      }`}
                    >
                      {room.roomType === 'group' ? (
                        <Users className="w-4 h-4" />
                      ) : (
                        <span>{meta.title.slice(0, 1)}</span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs sm:text-sm font-bold truncate">
                          {meta.title}
                        </p>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isUnread && (
                            <span
                              title="ያልተነበበ አዲስ መልዕክት"
                              className="w-2 h-2 rounded-full bg-[#8B1E1E] ring-2 ring-[#FBF4E2]"
                            />
                          )}
                          {room.lastMessageAtMs > 0 && room.lastMessageText && (
                            <span
                              className={`text-[10px] font-mono tabular-nums ${
                                isActive
                                  ? 'text-white/80'
                                  : isUnread
                                  ? 'text-[#8B1E1E] font-bold'
                                  : 'text-[#7D6C57]'
                              }`}
                            >
                              {formatPreviewTime(room.lastMessageAtMs)}
                            </span>
                          )}
                        </div>
                      </div>
                      <p
                        className={`text-[11px] truncate ${
                          isActive ? 'text-amber-200' : 'text-[#8B1E1E]'
                        }`}
                      >
                        {room.roomType === 'group' ? 'ቡድን' : 'የግል'} · {meta.subtitle}
                      </p>
                      <p
                        className={`text-[11px] truncate ${
                          isActive
                            ? 'text-white/85'
                            : isUnread
                            ? 'text-[#1F1915] font-semibold'
                            : 'text-[#5C4E3D]'
                        }`}
                      >
                        {draftText && !isActive ? (
                          <span className="text-[#8B1E1E] font-semibold">
                            ረቂቅ፦ {draftText}
                          </span>
                        ) : room.lastMessageText ? (
                          `${
                            room.lastMessageSenderUid === studentSession.uid
                              ? 'እርስዎ'
                              : room.lastMessageSenderName
                          }: ${room.lastMessageText}`
                        ) : (
                          'ውይይት ለመጀመር እዚህ ይጫኑ...'
                        )}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Chat Thread Area */}
        <div
          className={`lg:col-span-8 flex flex-col h-full min-h-0 bg-[#FFFDF7] relative ${
            mobileShowThread ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {selectedRoom && selectedMeta ? (
            <>
              {/* Thread Header */}
              <div className="px-4 py-3 border-b border-[#DFCFAF] bg-[#FBF4E2]/70 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowThread(false)}
                    className="lg:hidden p-1.5 rounded border border-[#D4C29E] bg-[#FFFDF7] text-[#0B53A6] cursor-pointer"
                    aria-label="ወደ ውይይቶች ዝርዝር ተመለስ"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <h4 className="text-sm sm:text-base font-bold text-[#0B53A6] truncate">
                      {selectedMeta.title}
                    </h4>
                    <p className="text-[11px] text-[#5C4E3D] truncate">
                      {selectedMeta.subtitle}
                      {selectedRoom.description && selectedRoom.roomType === 'group'
                        ? ` · ${selectedRoom.description}`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setThreadSearchOpen((v) => !v);
                      if (threadSearchOpen) setThreadSearchQuery('');
                    }}
                    title="በውይይቱ ውስጥ ፈልግ"
                    className={`p-2 rounded-md border text-xs cursor-pointer transition-colors ${
                      threadSearchOpen
                        ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                        : 'bg-[#FFFDF7] text-[#1F1915] border-[#D4C29E] hover:bg-[#FDF1D6]'
                    }`}
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>

                  {isCustomGroup && (
                    <button
                      type="button"
                      onClick={() => setMembersDrawerOpen((v) => !v)}
                      className={`px-2.5 py-1.5 text-xs font-semibold border rounded-md inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                        membersDrawerOpen
                          ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                          : 'border-[#D4C29E] bg-[#FFFDF7] text-[#1F1915] hover:bg-[#FDF1D6]'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>
                        {selectedRoom.isOpenToClass
                          ? 'የቡድን መረጃ'
                          : `አባላት (${selectedRoom.participantUids?.length || 1})`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Telegram-style In-Chat Search Strip */}
              {threadSearchOpen && (
                <div className="px-3.5 py-2 border-b border-[#DFCFAF] bg-[#FDF1D6]/70 flex items-center gap-2 shrink-0">
                  <Search className="w-3.5 h-3.5 text-[#0B53A6] shrink-0" />
                  <input
                    type="search"
                    autoFocus
                    value={threadSearchQuery}
                    onChange={(e) => setThreadSearchQuery(e.target.value)}
                    placeholder="በዚህ ውይይት ውስጥ ቃል ወይም ስም ይፈልጉ..."
                    className="flex-1 px-2.5 py-1 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915] focus:outline-none focus:border-[#0B53A6]"
                  />
                  {threadSearchQuery.trim() && (
                    <div className="flex items-center gap-1 shrink-0 text-[11px] font-mono tabular-nums text-[#3D3329]">
                      <span>
                        {searchMatchIds.length > 0
                          ? `${threadSearchCursor + 1}/${searchMatchIds.length}`
                          : '0/0'}
                      </span>
                      <button
                        type="button"
                        disabled={searchMatchIds.length === 0}
                        onClick={() => stepThreadSearch(-1)}
                        className="p-1 rounded border border-[#D4C29E] bg-[#FFFDF7] hover:bg-[#F3E7C9] disabled:opacity-40 cursor-pointer"
                        aria-label="ቀዳሚ ውጤት"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={searchMatchIds.length === 0}
                        onClick={() => stepThreadSearch(1)}
                        className="p-1 rounded border border-[#D4C29E] bg-[#FFFDF7] hover:bg-[#F3E7C9] disabled:opacity-40 cursor-pointer"
                        aria-label="ቀጣይ ውጤት"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setThreadSearchOpen(false);
                      setThreadSearchQuery('');
                    }}
                    className="p-1 text-[#5C4E3D] hover:text-[#1F1915] cursor-pointer"
                    aria-label="ፍለጋ ዝጋ"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Telegram-style Pinned Message Banner */}
              {selectedRoom.pinnedMessageId && selectedRoom.pinnedMessageText && (
                <div className="px-4 py-2 border-b border-[#DFCFAF] bg-[#FBF4E2] flex items-center justify-between gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => scrollToMessageById(selectedRoom.pinnedMessageId!)}
                    className="min-w-0 flex-1 text-left flex items-center gap-2 cursor-pointer group"
                  >
                    <Pin className="w-3.5 h-3.5 text-[#8B1E1E] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold text-[#8B1E1E] leading-tight">
                        የተሰካ መልዕክት · {selectedRoom.pinnedMessageSenderName || 'ተማሪ'}
                      </p>
                      <p className="text-xs text-[#1F1915] truncate group-hover:underline">
                        {selectedRoom.pinnedMessageText}
                      </p>
                    </div>
                  </button>
                  {canPinMessages && (
                    <button
                      type="button"
                      onClick={() => void handlePinOrUnpin(null)}
                      title="የተሰካውን አንሳ"
                      className="p-1 text-[#5C4E3D] hover:text-[#8B1E1E] rounded cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              {/* Custom Group Info & Members Drawer */}
              {membersDrawerOpen && selectedRoom.roomType === 'group' && (
                <div className="p-3.5 border-b border-[#DFCFAF] bg-[#FDF1D6]/65 space-y-3 max-h-64 overflow-y-auto shrink-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#8B1E1E]">
                      የቡድን መረጃ እና አባላት
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setMembersDrawerOpen(false);
                        setConfirmGroupAction(null);
                      }}
                      className="text-xs text-[#4A3E31] hover:underline cursor-pointer"
                    >
                      ዝጋ
                    </button>
                  </div>

                  {!selectedRoom.isOpenToClass && (
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#1F1915]">
                      {(selectedRoom.participantUids || []).map((uid) => {
                        const name =
                          directoryByUid.get(uid)?.fullName ||
                          selectedRoom.participantNames?.[uid] ||
                          'ተማሪ';
                        return (
                          <span key={uid} className="inline-flex items-center gap-1">
                            <span className="font-medium">{name}</span>
                            {uid === selectedRoom.createdByUid && (
                              <span className="text-[10px] text-[#8B1E1E]">(መስራች)</span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {isGroupCreator && isCustomGroup && (
                    <form
                      onSubmit={handleSaveGroupDetails}
                      className="pt-2 border-t border-[#DFCFAF] space-y-2"
                    >
                      <p className="text-[11px] font-semibold text-[#0B53A6]">
                        የቡድኑን ስም ወይም መግለጫ አስተካክል፦
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={120}
                          value={editGroupTitle}
                          onChange={(e) => setEditGroupTitle(e.target.value)}
                          placeholder="የቡድኑ ስም"
                          className="px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded"
                        />
                        <input
                          type="text"
                          maxLength={240}
                          value={editGroupDesc}
                          onChange={(e) => setEditGroupDesc(e.target.value)}
                          placeholder="አጭር መግለጫ"
                          className="px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={savingMembers || editGroupTitle.trim().length < 2}
                        className="px-3 py-1 text-[11px] font-semibold bg-[#0B53A6] text-white rounded hover:bg-[#09458B] disabled:opacity-50 cursor-pointer"
                      >
                        ለውጦችን አስቀምጥ
                      </button>
                    </form>
                  )}

                  {canManageGroupMembers && (
                    <div className="pt-2 border-t border-[#DFCFAF] space-y-2">
                      <p className="text-[11px] font-semibold text-[#0B53A6]">
                        አባላትን ጨምር ወይም አስወግድ፦
                      </p>
                      <input
                        type="search"
                        value={memberManageSearch}
                        onChange={(e) => setMemberManageSearch(e.target.value)}
                        placeholder="ተማሪ በስም ፈልግ..."
                        className="w-full px-2.5 py-1 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-28 overflow-y-auto">
                        {approvedClassmates
                          .filter((s) => {
                            const q = memberManageSearch.trim().toLowerCase();
                            return !q || s.fullName.toLowerCase().includes(q);
                          })
                          .map((peer) => {
                            const peerUid = peer.studentUid || peer.id;
                            const isMember = (selectedRoom.participantUids || []).includes(
                              peerUid
                            );
                            return (
                              <button
                                key={peerUid}
                                type="button"
                                disabled={savingMembers}
                                onClick={() =>
                                  handleToggleExistingGroupMember(peerUid, peer.fullName)
                                }
                                className={`text-left px-2.5 py-1 text-[11px] rounded border flex items-center justify-between gap-2 cursor-pointer ${
                                  isMember
                                    ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                                    : 'bg-[#FFFDF7] text-[#1F1915] border-[#DFCFAF] hover:bg-[#FBF4E2]'
                                }`}
                              >
                                <span className="truncate">{peer.fullName}</span>
                                {isMember && <Check className="w-3 h-3 shrink-0" />}
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  {(isGroupCreator && isCustomGroup) || canLeaveInviteGroup ? (
                    <div className="pt-2 border-t border-[#DFCFAF] flex flex-wrap items-center justify-between gap-2">
                      {confirmGroupAction ? (
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-[#8B1E1E]">
                            {confirmGroupAction === 'delete'
                              ? 'ይህን ቡድን ለሁሉም መሰረዝ ይፈልጋሉ?'
                              : 'ከዚህ ቡድን መውጣት ይፈልጋሉ?'}
                          </span>
                          <button
                            type="button"
                            disabled={savingMembers}
                            onClick={() => void handleDeleteOrLeaveGroup()}
                            className="px-2.5 py-1 bg-[#8B1E1E] text-white rounded text-[11px] font-semibold cursor-pointer"
                          >
                            አዎ
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmGroupAction(null)}
                            className="px-2.5 py-1 bg-[#FFFDF7] border border-[#D4C29E] rounded text-[11px] cursor-pointer"
                          >
                            ተው
                          </button>
                        </div>
                      ) : isGroupCreator && isCustomGroup ? (
                        <button
                          type="button"
                          onClick={() => setConfirmGroupAction('delete')}
                          className="text-xs font-semibold text-[#8B1E1E] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>ቡድኑን ሰርዝ</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmGroupAction('leave')}
                          className="text-xs font-semibold text-[#8B1E1E] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>ከቡድኑ ውጣ</span>
                        </button>
                      )}
                    </div>
                  ) : null}
                </div>
              )}

              {/* Messages Feed */}
              <div
                ref={messagesContainerRef}
                onScroll={handleFeedScroll}
                className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2 bg-[#FFFDF7] relative"
              >
                {messages.length >= messageLimit && (
                  <div className="text-center pb-2">
                    <button
                      type="button"
                      onClick={() => setMessageLimit((lim) => lim + 400)}
                      className="px-3 py-1 text-[11px] font-semibold bg-[#FBF4E2] border border-[#D4C29E] rounded text-[#0B53A6] hover:bg-[#F3E7C9] cursor-pointer"
                    >
                      ተጨማሪ የቆዩ መልዕክቶችን ጫን
                    </button>
                  </div>
                )}

                {loadingMessages ? (
                  <p className="text-xs text-[#5C4E3D] text-center py-8">
                    መልዕክቶች በመጫን ላይ ናቸው...
                  </p>
                ) : messages.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <MessageSquare className="w-8 h-8 text-[#0B53A6]/40 mx-auto" />
                    <p className="text-sm font-semibold text-[#1F1915]">
                      ገና ምንም መልዕክት አልተጻፈም
                    </p>
                    <p className="text-xs text-[#5C4E3D]">
                      የመጀመሪያውን ሰላምታ ወይም የትምህርት መልዕክት ከታች ይጻፉ።
                    </p>
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const isMine = msg.senderUid === studentSession.uid;
                    const msgMs = getMessageMs(msg.createdAt, msg.id);
                    const prevMsg = idx > 0 ? messages[idx - 1] : null;
                    const prevMs = prevMsg ? getMessageMs(prevMsg.createdAt, prevMsg.id) : 0;
                    const showDayDivider =
                      !prevMsg || getDayKey(msgMs) !== getDayKey(prevMs);
                    const isGroupedWithPrev =
                      Boolean(prevMsg) &&
                      !showDayDivider &&
                      prevMsg?.senderUid === msg.senderUid &&
                      Math.abs(msgMs - prevMs) < 180_000;

                    const timeStr = formatMessageTime(msg.createdAt, msg.id);
                    const senderClassLabel =
                      CLASS_LEVEL_LABELS[normalizeClassLevel(msg.senderClassLevel)] || '';
                    const isPinned = selectedRoom.pinnedMessageId === msg.id;
                    const isSearchMatch =
                      threadSearchOpen &&
                      threadSearchQuery.trim().length > 0 &&
                      searchMatchIds.includes(msg.id);
                    const isHighlighted = highlightedMsgId === msg.id || isSearchMatch;
                    const reactionsMap =
                      msg.reactions && typeof msg.reactions === 'object'
                        ? Object.entries(msg.reactions).filter(
                            ([, uids]) => Array.isArray(uids) && uids.length > 0
                          )
                        : [];

                    return (
                      <React.Fragment key={msg.id}>
                        {showDayDivider && (
                          <div className="py-2 flex items-center justify-center">
                            <span className="text-[11px] font-semibold text-[#5C4E3D] bg-[#FBF4E2] border border-[#DFCFAF] rounded px-3 py-0.5">
                              {formatDayDividerLabel(msgMs)}
                            </span>
                          </div>
                        )}

                        <div
                          ref={(el) => {
                            messageElRefs.current[msg.id] = el;
                          }}
                          className={`flex flex-col ${
                            isMine ? 'items-end' : 'items-start'
                          } ${isGroupedWithPrev ? 'mt-0.5' : 'mt-2.5'}`}
                        >
                          <div
                            className={`max-w-[88%] sm:max-w-[78%] rounded-lg px-3.5 py-2 space-y-1 transition-all ${
                              isMine
                                ? 'bg-[#0B53A6] text-white'
                                : 'bg-[#FBF4E2] border border-[#DFCFAF] text-[#1F1915]'
                            } ${
                              isHighlighted
                                ? 'ring-2 ring-[#C9973E] ring-offset-1'
                                : ''
                            }`}
                          >
                            {!isMine &&
                              selectedRoom.roomType === 'group' &&
                              !isGroupedWithPrev && (
                                <p className="text-[11px] font-bold text-[#8B1E1E]">
                                  {msg.senderName}
                                  {senderClassLabel && (
                                    <span className="font-normal text-[#5C4E3D]">
                                      {' '}
                                      · {senderClassLabel}
                                    </span>
                                  )}
                                </p>
                              )}

                            {msg.forwardedFromName && (
                              <p
                                className={`text-[10px] font-medium flex items-center gap-1 ${
                                  isMine ? 'text-amber-200' : 'text-[#0B53A6]'
                                }`}
                              >
                                <Forward className="w-3 h-3 shrink-0" />
                                <span>ከ {msg.forwardedFromName} የተጋራ</span>
                              </p>
                            )}

                            {msg.replyToId && msg.replyToSnippet && (
                              <button
                                type="button"
                                onClick={() => scrollToMessageById(msg.replyToId)}
                                className={`w-full text-left text-[11px] rounded px-2.5 py-1.5 border cursor-pointer ${
                                  isMine
                                    ? 'bg-white/10 border-white/25 text-white/90 hover:bg-white/15'
                                    : 'bg-[#FFFDF7] border-[#DFCFAF] text-[#4A3E31] hover:bg-[#FDF1D6]'
                                }`}
                              >
                                <p className="font-bold text-[10px] opacity-90">
                                  ↩ {msg.replyToSenderName}
                                </p>
                                <p className="truncate">{msg.replyToSnippet}</p>
                              </button>
                            )}

                            <p className="text-xs sm:text-sm whitespace-pre-wrap break-words leading-relaxed">
                              {msg.text}
                            </p>

                            {/* Reactions Row */}
                            {reactionsMap.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                                {reactionsMap.map(([emoji, uids]) => {
                                  const reactedByMe = uids.includes(studentSession.uid);
                                  return (
                                    <button
                                      key={emoji}
                                      type="button"
                                      onClick={() => void handleToggleReaction(msg, emoji)}
                                      className={`px-1.5 py-0.5 rounded text-[11px] inline-flex items-center gap-1 border cursor-pointer transition-colors ${
                                        isMine
                                          ? reactedByMe
                                            ? 'bg-white text-[#0B53A6] border-white font-bold'
                                            : 'bg-white/15 text-white border-white/25 hover:bg-white/25'
                                          : reactedByMe
                                          ? 'bg-[#0B53A6] text-white border-[#0B53A6] font-bold'
                                          : 'bg-[#FFFDF7] text-[#1F1915] border-[#D4C29E] hover:bg-[#FDF1D6]'
                                      }`}
                                    >
                                      <span>{emoji}</span>
                                      <span className="font-mono text-[10px] tabular-nums">
                                        {uids.length}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {/* Inline Telegram Actions + Metadata */}
                            <div
                              className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-0.5 text-[10px] ${
                                isMine ? 'text-white/80' : 'text-[#6A5A48]'
                              }`}
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingMsg(null);
                                    setReplyTo(msg);
                                    composerInputRef.current?.focus();
                                  }}
                                  className="inline-flex items-center gap-0.5 hover:underline cursor-pointer"
                                  title="መልስ"
                                >
                                  <Reply className="w-3 h-3" />
                                  <span>መልስ</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveReactionPickerMsgId((cur) =>
                                      cur === msg.id ? null : msg.id
                                    )
                                  }
                                  className="inline-flex items-center gap-0.5 hover:underline cursor-pointer"
                                  title="ምላሽ ስጥ"
                                >
                                  <Smile className="w-3 h-3" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setForwardingMsg(msg)}
                                  className="inline-flex items-center gap-0.5 hover:underline cursor-pointer"
                                  title="ለሌላ ክፍል ወይም ተማሪ አጋራ"
                                >
                                  <Forward className="w-3 h-3" />
                                  <span>አጋራ</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => void handleCopyMessage(msg)}
                                  className="inline-flex items-center gap-0.5 hover:underline cursor-pointer"
                                  title="ቅዳ"
                                >
                                  {copiedMsgId === msg.id ? (
                                    <Check className="w-3 h-3 text-emerald-300" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                </button>

                                {canPinMessages && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handlePinOrUnpin(isPinned ? null : msg)
                                    }
                                    className={`inline-flex items-center gap-0.5 hover:underline cursor-pointer ${
                                      isPinned ? 'font-bold underline' : ''
                                    }`}
                                    title={isPinned ? 'የተሰካውን አንሳ' : 'መልዕክቱን ሰካ'}
                                  >
                                    <Pin className="w-3 h-3" />
                                  </button>
                                )}

                                {isMine && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleStartEditMessage(msg)}
                                      className="inline-flex items-center gap-0.5 hover:underline cursor-pointer"
                                      title="መልዕክቱን አርም"
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                    {confirmDeleteMsgId === msg.id ? (
                                      <span className="inline-flex items-center gap-1 font-bold">
                                        <button
                                          type="button"
                                          onClick={() => void handleDeleteMessage(msg)}
                                          className="underline text-amber-200 cursor-pointer"
                                        >
                                          አጥፋ
                                        </button>
                                        <span>/</span>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteMsgId(null)}
                                          className="underline cursor-pointer"
                                        >
                                          ተው
                                        </button>
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteMsgId(msg.id)}
                                        className="inline-flex items-center gap-0.5 hover:underline cursor-pointer"
                                        title="መልዕክቱን አጥፋ"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>

                              <div className="flex items-center gap-1 ml-auto font-mono tabular-nums">
                                {Boolean(msg.editedAtMs) && (
                                  <span className="font-sans opacity-80">(ተስተካክሏል)</span>
                                )}
                                {timeStr && <span>{timeStr}</span>}
                                {isMine && <CheckCheck className="w-3 h-3 opacity-90" />}
                              </div>
                            </div>

                            {/* Quick Emoji Reaction Bar */}
                            {activeReactionPickerMsgId === msg.id && (
                              <div className="flex items-center gap-1 pt-1 border-t border-current/15">
                                {QUICK_REACTIONS.map((emoji) => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => void handleToggleReaction(msg, emoji)}
                                    className="px-1.5 py-0.5 text-sm rounded hover:bg-black/10 cursor-pointer"
                                  >
                                    {emoji}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })
                )}
              </div>

              {/* Floating Scroll-to-Bottom Button */}
              {showScrollBottom && (
                <button
                  type="button"
                  onClick={() => {
                    const el = messagesContainerRef.current;
                    if (!el) return;
                    shouldStickBottomRef.current = true;
                    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
                  }}
                  aria-label="ወደ ታች ውረድ"
                  className="absolute right-5 bottom-24 z-10 w-9 h-9 rounded-full bg-[#0B53A6] text-white shadow-md border border-white/40 flex items-center justify-center hover:bg-[#09458B] cursor-pointer"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              )}

              {/* Message Composer */}
              <form
                onSubmit={handleSendOrSaveEdit}
                className="border-t border-[#DFCFAF] bg-[#FBF4E2]/65 p-3 space-y-2 shrink-0 relative"
              >
                {editingMsg && (
                  <div className="bg-[#FFFDF7] border border-[#0B53A6]/40 rounded-md px-3 py-1.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-bold text-[#0B53A6]">
                        መልዕክት በማስተካከል ላይ፦{' '}
                      </span>
                      <span className="text-[#4A3E31] truncate inline-block max-w-[240px] sm:max-w-md align-bottom">
                        {editingMsg.text}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="p-0.5 text-[#8B1E1E] hover:bg-[#FDF2F2] rounded cursor-pointer"
                      aria-label="ማስተካከል አቋርጥ"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {replyTo && !editingMsg && (
                  <div className="bg-[#FFFDF7] border border-[#D4C29E] rounded-md px-3 py-1.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-bold text-[#0B53A6]">
                        መልስ ለ {replyTo.senderName}፦{' '}
                      </span>
                      <span className="text-[#4A3E31] truncate inline-block max-w-[240px] sm:max-w-md align-bottom">
                        {replyTo.text}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyTo(null)}
                      className="p-0.5 text-[#8B1E1E] hover:bg-[#FDF2F2] rounded cursor-pointer"
                      aria-label="መልስ አቋርጥ"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {emojiPickerOpen && (
                  <div className="flex flex-wrap items-center gap-1.5 bg-[#FFFDF7] border border-[#D4C29E] rounded-md px-2.5 py-1.5">
                    {COMPOSER_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => {
                          setComposerText(`${composerText}${em}`);
                          composerInputRef.current?.focus();
                        }}
                        className="text-base px-1.5 py-0.5 rounded hover:bg-[#F3E7C9] cursor-pointer"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEmojiPickerOpen((v) => !v)}
                    aria-label="ኢሞጂ አስገባ"
                    className={`p-2.5 rounded-md border shrink-0 cursor-pointer ${
                      emojiPickerOpen
                        ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                        : 'bg-[#FFFDF7] text-[#5C4E3D] border-[#D4C29E] hover:bg-[#F3E7C9]'
                    }`}
                  >
                    <Smile className="w-4 h-4" />
                  </button>

                  <textarea
                    ref={composerInputRef}
                    rows={2}
                    value={composerText}
                    onChange={(e) => setComposerText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSendOrSaveEdit();
                      }
                    }}
                    placeholder={
                      editingMsg
                        ? 'የተስተካከለውን መልዕክት ይጻፉ...'
                        : 'መልዕክትዎን እዚህ ይጻፉ... (Enter ለመላክ)'
                    }
                    className="flex-1 px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] resize-none focus:outline-none focus:border-[#0B53A6]"
                  />
                  <button
                    type="submit"
                    disabled={sending || !composerText.trim()}
                    className="px-4 py-2.5 text-xs sm:text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-50 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {editingMsg ? <Check className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                    <span>
                      {sending
                        ? 'በመላክ ላይ...'
                        : editingMsg
                        ? 'አስቀምጥ'
                        : 'ላክ'}
                    </span>
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
              <MessageSquare className="w-9 h-9 text-[#0B53A6]/45" />
              <p className="text-sm font-bold text-[#1F1915]">
                የውይይት መድረክ ይምረጡ
              </p>
              <p className="text-xs text-[#5C4E3D] max-w-sm">
                ከግራ በኩል የክፍልዎን ቡድን ይምረጡ፣ ወይም «የግል ውይይት ጀምር» በመጫን ከሚፈልጉት ተማሪ ጋር በቀጥታ ያውሩ።
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Modal: Forward Message (Telegram style) */}
      {forwardingMsg && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-[#FFFDF7] border-2 border-[#C9973E] rounded-lg w-full max-w-md max-h-[82vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 bg-[#0B53A6] text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h4 className="text-sm sm:text-base font-bold">
                  መልዕክት አጋራ (Forward)
                </h4>
                <p className="text-[11px] text-white/80 truncate">
                  {forwardingMsg.text}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setForwardingMsg(null)}
                className="p-1 rounded hover:bg-white/15 cursor-pointer"
                aria-label="ዝጋ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[#DFCFAF]">
              {allRooms.map((room) => {
                const meta = getRoomDisplayMeta(room);
                const isSending = forwardSendingRoomId === room.id;
                return (
                  <button
                    key={room.id}
                    type="button"
                    disabled={Boolean(forwardSendingRoomId)}
                    onClick={() => void handleForwardToRoom(room)}
                    className="w-full px-4 py-3 text-left hover:bg-[#FBF4E2] flex items-center justify-between gap-3 cursor-pointer disabled:opacity-60"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1F1915] truncate">
                        {meta.title}
                      </p>
                      <p className="text-[11px] text-[#8B1E1E] truncate">
                        {room.roomType === 'group' ? 'ቡድን' : 'የግል'} · {meta.subtitle}
                      </p>
                    </div>
                    <span className="px-3 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded shrink-0">
                      {isSending ? 'በመላክ ላይ...' : 'ላክ'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Start Individual (1-on-1) Chat */}
      {directPickerOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-[#FFFDF7] border-2 border-[#C9973E] rounded-lg w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 bg-[#0B53A6] text-white flex items-center justify-between gap-3">
              <div>
                <h4 className="text-sm sm:text-base font-bold">
                  የግል ውይይት (Individual Chat) ጀምር
                </h4>
                <p className="text-[11px] text-white/80">
                  በቀጥታ መወያየት የሚፈልጉትን ተማሪ ይምረጡ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDirectPickerOpen(false)}
                className="p-1 rounded hover:bg-white/15 cursor-pointer"
                aria-label="ዝጋ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-[#DFCFAF] bg-[#FBF4E2]/70 space-y-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#7D6C57] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={peerSearch}
                  onChange={(e) => setPeerSearch(e.target.value)}
                  placeholder="የተማሪ ስም ወይም የክርስትና ስም ፈልግ..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { key: 'all', label: 'ሁሉም ክፍሎች' },
                    { key: 'kedamay', label: CLASS_LEVEL_LABELS.kedamay },
                    { key: 'kaelay', label: CLASS_LEVEL_LABELS.kaelay },
                    { key: 'salsay', label: CLASS_LEVEL_LABELS.salsay },
                    { key: 'rabay', label: CLASS_LEVEL_LABELS.rabay },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setPeerClassFilter(c.key)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded border cursor-pointer ${
                      peerClassFilter === c.key
                        ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                        : 'bg-[#FFFDF7] text-[#3D3329] border-[#DFCFAF] hover:bg-[#F3E7C9]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#DFCFAF]">
              {filteredPeers.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#5C4E3D]">
                  የሚዛመድ የጸደቀ ተማሪ አልተገኘም።
                </div>
              ) : (
                filteredPeers.map((peer) => {
                  const peerUid = peer.studentUid || peer.id;
                  const isBusy = openingDirectUid === peerUid;
                  return (
                    <button
                      key={peerUid}
                      type="button"
                      disabled={Boolean(openingDirectUid)}
                      onClick={() => void handleOpenDirectWithPeer(peer)}
                      className="w-full px-4 py-3 text-left hover:bg-[#FBF4E2] flex items-center justify-between gap-3 cursor-pointer disabled:opacity-60"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1F1915] truncate">
                          {peer.fullName}
                          {peer.baptismalName && (
                            <span className="text-xs font-normal text-[#5C4E3D] ml-1.5">
                              ({peer.baptismalName})
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-[#8B1E1E]">
                          {CLASS_LEVEL_LABELS[normalizeClassLevel(peer.classLevel)]}
                        </p>
                      </div>
                      <span className="px-3 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded shrink-0">
                        {isBusy ? 'በመክፈት ላይ...' : 'አውራ'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Create New Group Chat */}
      {createGroupOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateGroup}
            className="bg-[#FFFDF7] border-2 border-[#C9973E] rounded-lg w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden shadow-xl"
          >
            <div className="px-5 py-3.5 bg-[#0B53A6] text-white flex items-center justify-between gap-3">
              <div>
                <h4 className="text-sm sm:text-base font-bold">
                  አዲስ የተማሪዎች የውይይት ቡድን ፍጠር
                </h4>
                <p className="text-[11px] text-white/80">
                  የትምህርት መረዳጃ፣ የጥናት ወይም የመዝሙር ቡድን ይክፈቱ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateGroupOpen(false)}
                className="p-1 rounded hover:bg-white/15 cursor-pointer"
                aria-label="ዝጋ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#1F1915] mb-1">
                  የቡድኑ ስም <span className="text-[#8B1E1E]">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={newGroupTitle}
                  onChange={(e) => setNewGroupTitle(e.target.value)}
                  placeholder="ምሳሌ፡ የመጽሐፍ ቅዱስ ጥናት ቡድን"
                  className="w-full px-3 py-2 text-sm bg-[#FBF4E2]/50 border border-[#D4C29E] rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1F1915] mb-1">
                  አጭር መግለጫ (አማራጭ)
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={newGroupDesc}
                  onChange={(e) => setNewGroupDesc(e.target.value)}
                  placeholder="የቡድኑ ዓላማ..."
                  className="w-full px-3 py-2 text-sm bg-[#FBF4E2]/50 border border-[#D4C29E] rounded-md"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#1F1915]">
                  ማን መሳተፍ ይችላል?
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      {
                        id: 'my_class',
                        title: 'የክፍሌ ተማሪዎች',
                        sub: CLASS_LEVEL_LABELS[myClassLevel],
                      },
                      {
                        id: 'all_school',
                        title: 'ሁሉም ተማሪዎች',
                        sub: 'ከሁሉም ክፍሎች',
                      },
                      {
                        id: 'invite_only',
                        title: 'የተመረጡ አባላት ብቻ',
                        sub: 'ከታች ይምረጡ',
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setNewGroupMode(opt.id)}
                      className={`p-2.5 text-left rounded-md border cursor-pointer transition-colors ${
                        newGroupMode === opt.id
                          ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                          : 'bg-[#FBF4E2]/60 text-[#1F1915] border-[#DFCFAF] hover:bg-[#F3E7C9]'
                      }`}
                    >
                      <p className="text-xs font-bold">{opt.title}</p>
                      <p
                        className={`text-[10px] ${
                          newGroupMode === opt.id ? 'text-white/80' : 'text-[#5C4E3D]'
                        }`}
                      >
                        {opt.sub}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {newGroupMode === 'invite_only' && (
                <div className="border border-[#DFCFAF] rounded-md p-3 bg-[#FBF4E2]/45 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#0B53A6]">
                      የቡድን አባላትን ይምረጡ ({newGroupMemberUids.length} ተመርጠዋል)
                    </label>
                  </div>
                  <input
                    type="search"
                    value={newGroupMemberSearch}
                    onChange={(e) => setNewGroupMemberSearch(e.target.value)}
                    placeholder="ተማሪ በስም ፈልግ..."
                    className="w-full px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded"
                  />
                  <div className="max-h-40 overflow-y-auto divide-y divide-[#DFCFAF] border border-[#DFCFAF] rounded bg-[#FFFDF7]">
                    {filteredGroupCandidates.length === 0 ? (
                      <p className="p-3 text-xs text-[#5C4E3D] text-center">
                        ተማሪ አልተገኘም።
                      </p>
                    ) : (
                      filteredGroupCandidates.map((peer) => {
                        const peerUid = peer.studentUid || peer.id;
                        const checked = newGroupMemberUids.includes(peerUid);
                        return (
                          <label
                            key={peerUid}
                            className="px-3 py-2 flex items-center justify-between gap-2 text-xs cursor-pointer hover:bg-[#FBF4E2]/60"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setNewGroupMemberUids((prev) =>
                                    prev.includes(peerUid)
                                      ? prev.filter((u) => u !== peerUid)
                                      : [...prev, peerUid]
                                  )
                                }
                                className="cursor-pointer"
                              />
                              <span className="font-medium text-[#1F1915] truncate">
                                {peer.fullName}
                              </span>
                            </div>
                            <span className="text-[10px] text-[#5C4E3D] shrink-0">
                              {CLASS_LEVEL_LABELS[normalizeClassLevel(peer.classLevel)]}
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-[#DFCFAF] bg-[#FBF4E2]/70 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateGroupOpen(false)}
                className="px-4 py-2 text-xs font-semibold border border-[#D4C29E] bg-[#FFFDF7] rounded-md text-[#1F1915] hover:bg-[#F3E7C9] cursor-pointer"
              >
                ሰርዝ
              </button>
              <button
                type="submit"
                disabled={creatingGroup || newGroupTitle.trim().length < 2}
                className="px-4 py-2 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-50 cursor-pointer"
              >
                {creatingGroup ? 'በመፍጠር ላይ...' : 'ቡድኑን ፍጠር'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
