const Category = require('../models/Category');
const Skill = require('../models/Skill');
const WorkerSkill = require('../models/WorkerSkill');

class SkillService {
  async getCatalog({ includeInactive = false, includeEmpty = false } = {}) {
    const [categories, skills] = await Promise.all([
      Category.all({ includeInactive }),
      Skill.all()
    ]);

    const catalog = categories.map((category) => {
      const categorySkills = skills
        .filter((skill) => skill.category_id === category.id)
        .map((skill) => ({
          id: skill.id,
          name: skill.name,
          category_id: skill.category_id
        }));

      return {
        id: category.id,
        name: category.name,
        description: category.description,
        icon: category.icon,
        is_active: category.is_active,
        skills: categorySkills,
        skill_count: categorySkills.length
      };
    });

    if (!includeEmpty) {
      return catalog.filter((category) => category.skill_count > 0);
    }

    return catalog;
  }

  async getWorkerSkills(workerId) {
    return WorkerSkill.findByWorker(workerId);
  }

  async updateWorkerSkills(workerId, skillIds = []) {
    const normalized = Array.from(
      new Set(
        (skillIds || [])
          .map((id) => parseInt(id, 10))
          .filter((id) => !Number.isNaN(id))
      )
    );

    if (!normalized.length) {
      return WorkerSkill.replaceForWorker(workerId, []);
    }

    const existing = await Skill.findByIds(normalized);
    if (existing.length !== normalized.length) {
      throw new Error('One or more skills are invalid');
    }

    return WorkerSkill.replaceForWorker(workerId, normalized);
  }
}

module.exports = new SkillService();

