// src/models/Worker.js
class Worker {
  constructor(data) {
    this.id = data.id;
    this.email = data.email;
    this.full_name = data.full_name || 'Worker';
    this.phone = data.phone;
    this.bio = data.bio;
    this.avatar = data.avatar;
    this.average_rating = Number(data.average_rating || 0).toFixed(1);
    this.created_at = data.created_at;
    this.total_reviews = Number(data.total_reviews || 0);

    // Stats từ task_assignments
    this.completed_tasks = Number(data.completed_tasks || 0);
    this.active_tasks = Number(data.active_tasks || 0);
    this.total_earned = Number(data.total_earned || 0);

    // Skills & categories
    this.skills = data.skills || [];
    this.categories = data.categories || [];

    // Tính toán thêm
    this.title = data.bio ? data.bio.split('.')[0].trim() || 'Skilled Worker' : 'Skilled Worker';
    this.hourly_rate = data.hourly_rate != null
      ? Number(data.hourly_rate)
      : (this.completed_tasks > 0 ? 250000 : 150000);
    this.success_rate = this.completed_tasks > 0
      ? Math.round((this.completed_tasks / (this.completed_tasks + this.active_tasks || 1)) * 100)
      : 0;
    this.availability = data.availability || (this.active_tasks > 0 ? 'busy' : 'available');
  }

  toJSON() {
    return {
      id: this.id,
      email: this.email,
      full_name: this.full_name,
      phone: this.phone,
      bio: this.bio,
      avatar: this.avatar,
      average_rating: this.average_rating,
      title: this.title,
      hourly_rate: this.hourly_rate,
      success_rate: this.success_rate,
      total_reviews: this.total_reviews,
      completed_tasks: this.completed_tasks,
      active_tasks: this.active_tasks,
      total_earned: this.total_earned,
      skills: this.skills,
      categories: this.categories,
      availability: this.availability,
      created_at: this.created_at,
    };
  }
}

module.exports = Worker;