const express = require('express');
const jwt = require('jsonwebtoken');
const PersonalNote = require('../models/PersonalNote');

const router = express.Router();

function getJwtSecret() {
  return process.env.JWT_SECRET || 'inmy_local_dev_jwt_secret_key_2026_change_in_prod';
}

function requireNoteOwner(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Authentication required' });

    const decoded = jwt.verify(token, getJwtSecret());
    if (!decoded.id) return res.status(403).json({ message: 'Invalid token' });

    if (['admin', 'inmy_manager', 'inmy_staff', 'partner'].includes(decoded.role)) {
      req.noteOwnerRole = decoded.role;
      req.noteOwnerId = decoded.id;
      return next();
    }
    if (decoded.role === 'staff' && decoded.partnerId) {
      req.noteOwnerRole = 'partner';
      req.noteOwnerId = decoded.partnerId;
      return next();
    }

    return res.status(403).json({ message: 'Unauthorized role for sticky notes' });
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

router.use(requireNoteOwner);

const VALID_COLORS = ['yellow', 'mint', 'sky', 'lavender', 'peach', 'rose'];

router.get('/', async (req, res, next) => {
  try {
    const notes = await PersonalNote.find({
      ownerRole: req.noteOwnerRole,
      ownerId: req.noteOwnerId,
    })
      .sort({ isPinned: -1, noteDate: -1, createdAt: -1 })
      .limit(100)
      .lean();
    return res.json({ notes });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim();
    const content = String(req.body.content || '').trim();
    const noteDate = String(req.body.noteDate || new Date().toISOString().slice(0, 10)).trim();
    const color = VALID_COLORS.includes(req.body.color) ? req.body.color : 'yellow';
    const isPinned = req.body.isPinned !== false;
    if (!title) return res.status(400).json({ message: 'Note title is required' });

    const note = await PersonalNote.create({
      ownerRole: req.noteOwnerRole,
      ownerId: req.noteOwnerId,
      noteDate,
      title,
      content,
      color,
      isPinned,
    });
    return res.status(201).json({ note });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const patch = {};
    if (req.body.title !== undefined) patch.title = String(req.body.title).trim();
    if (req.body.content !== undefined) patch.content = String(req.body.content).trim();
    if (req.body.noteDate !== undefined) patch.noteDate = String(req.body.noteDate).trim();
    if (req.body.color !== undefined && VALID_COLORS.includes(req.body.color)) {
      patch.color = req.body.color;
    }
    if (req.body.isPinned !== undefined) patch.isPinned = Boolean(req.body.isPinned);

    const note = await PersonalNote.findOneAndUpdate(
      { _id: req.params.id, ownerRole: req.noteOwnerRole, ownerId: req.noteOwnerId },
      { $set: patch },
      { new: true }
    );
    if (!note) return res.status(404).json({ message: 'Note not found' });
    return res.json({ note });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await PersonalNote.findOneAndDelete({
      _id: req.params.id,
      ownerRole: req.noteOwnerRole,
      ownerId: req.noteOwnerId,
    });
    return res.json({ message: 'Note deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
