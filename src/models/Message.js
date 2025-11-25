// src/models/Message.js
const db = require('../config/database');  // ← Đây là class Database của bạn, KHÔNG có .all() trực tiếp

class Message {
  // Tạo HOẶC lấy conversation đã tồn tại
  static async getOrCreateConversation(user1_id, user2_id, task_id = null) {
    const sorted = [user1_id, user2_id].sort((a, b) => a - b);
    const user1 = sorted[0];
    const user2 = sorted[1];

    // DÙNG .get() từ wrapper
    let conversation = await db.get(
      `SELECT * FROM conversations WHERE user1_id = ? AND user2_id = ?`,
      [user1, user2]
    );

    if (!conversation) {
      // DÙNG .run() từ wrapper
      const result = await db.run(
        `INSERT INTO conversations (user1_id, user2_id, task_id) VALUES (?, ?, ?)`,
        [user1, user2, task_id || null]
      );
      conversation = { id: result.id, user1_id: user1, user2_id: user2, task_id };
    }

    return conversation;
  }

  static async create(messageData) {
    const conversation = await this.getOrCreateConversation(
      messageData.sender_id,
      messageData.receiver_id,
      messageData.task_id || null
    );

    const result = await db.run(
      `INSERT INTO messages (conversation_id, sender_id, receiver_id, content, attachment, task_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        conversation.id,
        messageData.sender_id,
        messageData.receiver_id,
        messageData.content,
        messageData.attachment || null,
        messageData.task_id || null
      ]
    );

    return this.findById(result.id);
  }

  static async findById(id) {
    return await db.get(
      `SELECT m.*, 
              s.full_name as sender_name, s.avatar as sender_avatar,
              r.full_name as receiver_name, r.avatar as receiver_avatar
       FROM messages m
       LEFT JOIN users s ON m.sender_id = s.id
       LEFT JOIN users r ON m.receiver_id = r.id
       WHERE m.id = ?`,
      [id]
    );
  }

  static async getConversation(userId, otherUserId, taskId = null) {
    const conversation = await this.getOrCreateConversation(userId, otherUserId, taskId);

    return await db.query(  // ← Dùng .query() thay vì .all()
      `SELECT m.*, 
              s.full_name as sender_name, s.avatar as sender_avatar,
              r.full_name as receiver_name, r.avatar as receiver_avatar
       FROM messages m
       LEFT JOIN users s ON m.sender_id = s.id
       LEFT JOIN users r ON m.receiver_id = r.id
       WHERE m.conversation_id = ?
       ORDER BY m.created_at ASC`,
      [conversation.id]
    );
  }

  static async getConversationsList(userId) {
    const sql = `
      SELECT 
        c.id as conversation_id,
        c.task_id,
        t.title as task_title,
        CASE WHEN c.user1_id = ? THEN c.user2_id ELSE c.user1_id END as other_user_id,
        u.full_name as other_user_name,
        u.avatar as other_user_avatar,
        u.type as other_user_type,
        m_last.content as last_message,
        m_last.created_at as last_message_time,
        unread.count as unread_count
      FROM conversations c
      LEFT JOIN users u ON (
        CASE WHEN c.user1_id = ? THEN c.user2_id ELSE c.user1_id END = u.id
      )
      LEFT JOIN tasks t ON c.task_id = t.id
      LEFT JOIN messages m_last ON (
        m_last.id = (
          SELECT id FROM messages m2 
          WHERE m2.conversation_id = c.id 
          ORDER BY m2.created_at DESC LIMIT 1
        )
      )
      LEFT JOIN (
        SELECT conversation_id, COUNT(*) as count 
        FROM messages m3 
        WHERE m3.receiver_id = ? AND m3.is_read = 0
        GROUP BY conversation_id
      ) unread ON unread.conversation_id = c.id
      WHERE c.user1_id = ? OR c.user2_id = ?
      ORDER BY last_message_time DESC NULLS LAST
    `;

    return await db.query(sql, [userId, userId, userId, userId, userId]);
  }

  static async markAsRead(senderId, receiverId) {
    const conversation = await this.getOrCreateConversation(receiverId, senderId);
    await db.run(
      `UPDATE messages SET is_read = 1 WHERE conversation_id = ? AND receiver_id = ? AND is_read = 0`,
      [conversation.id, receiverId]
    );
  }

  static async getUnreadCount(userId) {
    const row = await db.get(
      `SELECT COUNT(*) as count FROM messages WHERE receiver_id = ? AND is_read = 0`,
      [userId]
    );
    return row?.count || 0;
  }

  static async delete(id, userId) {
    await db.run(`DELETE FROM messages WHERE id = ? AND sender_id = ?`, [id, userId]);
  }
}

module.exports = Message;