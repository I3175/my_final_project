import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../providers/auth_provider.dart';

const Color _midnightBlue = Color(0xFF101828);
const Color _neonTeal = Color(0xFF00B4D8);
const Color _sunsetOrange = Color(0xFFFF7B54);
const Color _softSurface = Color(0xFFF5F6FA);

class WorkerHomeScreen extends StatelessWidget {
  const WorkerHomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context);
    final user = authProvider.user;

    return Scaffold(
      backgroundColor: _softSurface,
      body: SafeArea(
        child: CustomScrollView(
          key: const ValueKey('worker_dashboard'),
          slivers: [
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 16, 20, 0),
                child: _Header(
                  name: user?.fullName ?? 'Taskmaster Pro',
                  email: user?.email ?? 'tasker@example.com',
                  onLogout: authProvider.logout,
                ),
              ),
            ),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 24, 20, 8),
                child: Wrap(
                  spacing: 12,
                  runSpacing: 12,
                  children: const [
                    _QuickActionChip(
                      icon: Icons.assignment_turned_in_rounded,
                      label: 'Nhận task mới',
                    ),
                    _QuickActionChip(
                      icon: Icons.schedule_rounded,
                      label: 'Lịch hôm nay',
                    ),
                    _QuickActionChip(
                      icon: Icons.payments_outlined,
                      label: 'Thanh toán',
                    ),
                    _QuickActionChip(
                      icon: Icons.support_agent,
                      label: 'Hỗ trợ 24/7',
                    ),
                  ],
                ),
              ),
            ),
            SliverPadding(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
              sliver: SliverToBoxAdapter(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: const [
                    Expanded(child: _MetricTile(title: 'Thu nhập tuần', value: '\$1,240', trend: '+12%')),
                    SizedBox(width: 16),
                    Expanded(child: _MetricTile(title: 'Task đang làm', value: '5', trend: '2 urgent')),
                  ],
                ),
              ),
            ),
            SliverPadding(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
              sliver: SliverToBoxAdapter(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: const [
                    Expanded(child: _MetricTile(title: 'Điểm hoàn thành', value: '96%', trend: '+4 pts')),
                    SizedBox(width: 16),
                    Expanded(child: _MetricTile(title: 'Đánh giá', value: '4.9', trend: '185 reviews')),
                  ],
                ),
              ),
            ),
            const SliverToBoxAdapter(
              child: Padding(
                padding: EdgeInsets.fromLTRB(20, 8, 20, 4),
                child: _SectionHeader(title: 'Pipeline nhiệm vụ'),
              ),
            ),
            SliverToBoxAdapter(
              child: SizedBox(
                height: 150,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
                  children: const [
                    _TaskStageCard(
                      title: 'Yêu cầu mới',
                      count: 3,
                      subtitle: 'Chờ phản hồi < 2h',
                      color: _neonTeal,
                    ),
                    _TaskStageCard(
                      title: 'Đang thực hiện',
                      count: 4,
                      subtitle: '2 task onsite',
                      color: _sunsetOrange,
                    ),
                    _TaskStageCard(
                      title: 'Chờ thanh toán',
                      count: 2,
                      subtitle: 'Follow-up khách',
                      color: _midnightBlue,
                    ),
                  ],
                ),
              ),
            ),
            const SliverToBoxAdapter(
              child: Padding(
                padding: EdgeInsets.fromLTRB(20, 16, 20, 4),
                child: _SectionHeader(title: 'Task nổi bật hôm nay'),
              ),
            ),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: Column(
                  children: const [
                    _ActiveTaskCard(
                      project: 'Deep Cleaning Penthouse',
                      client: 'Ava Thompson',
                      period: '09:00 - 12:30',
                      payout: '\$320',
                      statusColor: _neonTeal,
                    ),
                    SizedBox(height: 12),
                    _ActiveTaskCard(
                      project: 'Office Maintenance Sprint',
                      client: 'Bright Labs',
                      period: '14:00 - 17:00',
                      payout: '\$410',
                      statusColor: _sunsetOrange,
                    ),
                  ],
                ),
              ),
            ),
            const SliverToBoxAdapter(
              child: Padding(
                padding: EdgeInsets.fromLTRB(20, 24, 20, 4),
                child: _SectionHeader(title: 'Lịch & di chuyển'),
              ),
            ),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: _ScheduleBoard(),
              ),
            ),
            const SliverToBoxAdapter(
              child: Padding(
                padding: EdgeInsets.fromLTRB(20, 24, 20, 4),
                child: _SectionHeader(title: 'Thu nhập & thưởng'),
              ),
            ),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: _EarningOverview(),
              ),
            ),
            const SliverToBoxAdapter(
              child: Padding(
                padding: EdgeInsets.fromLTRB(20, 24, 20, 4),
                child: _SectionHeader(title: 'Phản hồi gần đây'),
              ),
            ),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: Column(
                  children: const [
                    _ReviewTile(
                      client: 'Daniel Green',
                      comment: 'Rất chuyên nghiệp, hoàn thành nhanh và sạch sẽ.',
                      rating: 5,
                      project: 'Luxury Condo Cleaning',
                    ),
                    SizedBox(height: 12),
                    _ReviewTile(
                      client: 'Nova Realty',
                      comment: 'Báo cáo chi tiết, hỗ trợ ngoài giờ cực kỳ helpful.',
                      rating: 4,
                      project: 'Office Turnover Prep',
                    ),
                  ],
                ),
              ),
            ),
            const SliverToBoxAdapter(
              child: Padding(
                padding: EdgeInsets.fromLTRB(20, 28, 20, 20),
                child: _ResourcePanel(),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header({
    required this.name,
    required this.email,
    required this.onLogout,
  });

  final String name;
  final String email;
  final Future<void> Function() onLogout;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [_midnightBlue, Color(0xFF172540)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(24),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const CircleAvatar(
                radius: 30,
                backgroundColor: Colors.white10,
                child: Icon(Icons.construction, color: Colors.white),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Xin chào, $name',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 20,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    Text(
                      email,
                      style: const TextStyle(color: Colors.white70),
                    ),
                  ],
                ),
              ),
              IconButton(
                onPressed: onLogout,
                icon: const Icon(Icons.logout, color: Colors.white),
              ),
            ],
          ),
          const SizedBox(height: 18),
          const Text(
            'Bạn có 3 yêu cầu mới và 2 task cần cập nhật biên bản.',
            style: TextStyle(color: Colors.white70),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              FilledButton.icon(
                style: FilledButton.styleFrom(
                  backgroundColor: _neonTeal,
                  foregroundColor: _midnightBlue,
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                ),
                onPressed: () {},
                icon: const Icon(Icons.playlist_add_check_circle_outlined),
                label: const Text('Bắt đầu ca làm'),
              ),
              const SizedBox(width: 12),
              TextButton.icon(
                onPressed: () {},
                style: TextButton.styleFrom(foregroundColor: Colors.white),
                icon: const Icon(Icons.calendar_today),
                label: const Text('Xem lịch tuần'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _QuickActionChip extends StatelessWidget {
  const _QuickActionChip({required this.icon, required this.label});

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Chip(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      backgroundColor: Colors.white,
      avatar: CircleAvatar(
        backgroundColor: _softSurface,
        child: Icon(icon, color: _midnightBlue),
      ),
      label: Text(label),
    );
  }
}

class _MetricTile extends StatelessWidget {
  const _MetricTile({required this.title, required this.value, required this.trend});

  final String title;
  final String value;
  final String trend;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: const TextStyle(color: Colors.grey)),
          const SizedBox(height: 8),
          Text(
            value,
            style: const TextStyle(fontSize: 26, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 4),
          Text(
            trend,
            style: const TextStyle(color: _midnightBlue),
          ),
        ],
      ),
    );
  }
}

class _SectionHeader extends StatelessWidget {
  const _SectionHeader({required this.title});

  final String title;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Text(
          title,
          style: const TextStyle(
            fontSize: 18,
            fontWeight: FontWeight.w700,
          ),
        ),
        const Spacer(),
        TextButton(
          onPressed: () {},
          child: const Text('Chi tiết'),
        ),
      ],
    );
  }
}

class _TaskStageCard extends StatelessWidget {
  const _TaskStageCard({
    required this.title,
    required this.count,
    required this.subtitle,
    required this.color,
  });

  final String title;
  final int count;
  final String subtitle;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 220,
      margin: const EdgeInsets.only(right: 16),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: color.withOpacity(0.2)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CircleAvatar(
            backgroundColor: color.withOpacity(0.12),
            foregroundColor: color,
            child: const Icon(Icons.timeline),
          ),
          const SizedBox(height: 16),
          Text(
            title,
            style: const TextStyle(fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 12),
          Text(
            '$count task',
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.bold,
              color: color,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            subtitle,
            style: const TextStyle(color: Colors.grey),
          ),
        ],
      ),
    );
  }
}

class _ActiveTaskCard extends StatelessWidget {
  const _ActiveTaskCard({
    required this.project,
    required this.client,
    required this.period,
    required this.payout,
    required this.statusColor,
  });

  final String project;
  final String client;
  final String period;
  final String payout;
  final Color statusColor;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                backgroundColor: statusColor.withOpacity(0.12),
                foregroundColor: statusColor,
                child: const Icon(Icons.cleaning_services_rounded),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(project, style: const TextStyle(fontWeight: FontWeight.w700)),
                    Text('Khách: $client', style: const TextStyle(color: Colors.grey)),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                decoration: BoxDecoration(
                  color: statusColor.withOpacity(0.14),
                  borderRadius: BorderRadius.circular(24),
                ),
                child: Text(
                  payout,
                  style: TextStyle(color: statusColor, fontWeight: FontWeight.w600),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              const Icon(Icons.schedule, size: 18, color: Colors.grey),
              const SizedBox(width: 6),
              Text(period, style: const TextStyle(color: Colors.black87)),
              const Spacer(),
              TextButton.icon(
                onPressed: () {},
                icon: const Icon(Icons.navigation, size: 18),
                label: const Text('Chỉ đường'),
              ),
            ],
          ),
          const Divider(height: 24),
          Row(
            children: [
              const Icon(Icons.check_circle_outline, color: _midnightBlue),
              const SizedBox(width: 6),
              const Text('Checklist 4/6 bước hoàn thành'),
              const Spacer(),
              FilledButton.tonal(
                onPressed: () {},
                style: FilledButton.styleFrom(
                  backgroundColor: _softSurface,
                  foregroundColor: _midnightBlue,
                ),
                child: const Text('Cập nhật'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _ScheduleBoard extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final slots = [
      _ScheduleSlot(
        time: '07:30',
        title: 'Chuẩn bị dụng cụ',
        location: 'Kho TaskMaster · 20 phút',
        status: 'Hoàn tất',
      ),
      _ScheduleSlot(
        time: '09:00',
        title: 'Deep Cleaning Penthouse',
        location: 'Vinhomes Central Park',
        status: 'Đang diễn ra',
      ),
      _ScheduleSlot(
        time: '14:00',
        title: 'Office Maintenance Sprint',
        location: 'District 1',
        status: 'Sắp tới',
      ),
    ];

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
      ),
      child: Column(
        children: slots.map((slot) => _ScheduleTile(slot: slot)).toList(),
      ),
    );
  }
}

class _ScheduleSlot {
  const _ScheduleSlot({
    required this.time,
    required this.title,
    required this.location,
    required this.status,
  });

  final String time;
  final String title;
  final String location;
  final String status;
}

class _ScheduleTile extends StatelessWidget {
  const _ScheduleTile({required this.slot});

  final _ScheduleSlot slot;

  Color _statusColor(String status) {
    switch (status) {
      case 'Hoàn tất':
        return _neonTeal;
      case 'Đang diễn ra':
        return _sunsetOrange;
      default:
        return _midnightBlue;
    }
  }

  @override
  Widget build(BuildContext context) {
    final color = _statusColor(slot.status);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Column(
            children: [
              Text(
                slot.time,
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                ),
              ),
              Container(
                width: 2,
                height: 40,
                color: color.withOpacity(0.2),
              ),
            ],
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(
                      slot.title,
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                    const Spacer(),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: color.withOpacity(0.12),
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: Text(
                        slot.status,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: color,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    const Icon(Icons.location_on_outlined, size: 16, color: Colors.grey),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        slot.location,
                        style: const TextStyle(color: Colors.grey),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _EarningOverview extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final tiles = [
      _EarningTile(
        label: 'Đã thanh toán',
        amount: '\$5,420.80',
        subtitle: '4 tuần gần nhất',
        icon: Icons.payments_rounded,
        color: _neonTeal,
      ),
      _EarningTile(
        label: 'Chờ duyệt',
        amount: '\$980.00',
        subtitle: '2 client chưa confirm',
        icon: Icons.hourglass_top_outlined,
        color: _sunsetOrange,
      ),
      _EarningTile(
        label: 'Thưởng chất lượng',
        amount: '\$320.00',
        subtitle: 'Tăng 20% so với tuần trước',
        icon: Icons.emoji_events_outlined,
        color: _midnightBlue,
      ),
    ];

    return Column(
      children: tiles
          .map(
            (tile) => Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: _EarningTileWidget(tile: tile),
            ),
          )
          .toList(),
    );
  }
}

class _EarningTile {
  const _EarningTile({
    required this.label,
    required this.amount,
    required this.subtitle,
    required this.icon,
    required this.color,
  });

  final String label;
  final String amount;
  final String subtitle;
  final IconData icon;
  final Color color;
}

class _EarningTileWidget extends StatelessWidget {
  const _EarningTileWidget({required this.tile});

  final _EarningTile tile;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        children: [
          CircleAvatar(
            backgroundColor: tile.color.withOpacity(0.15),
            foregroundColor: tile.color,
            child: Icon(tile.icon),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(tile.label, style: const TextStyle(color: Colors.grey)),
                const SizedBox(height: 6),
                Text(
                  tile.amount,
                  style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold),
                ),
                Text(tile.subtitle, style: const TextStyle(color: Colors.black54)),
              ],
            ),
          ),
          IconButton(
            onPressed: () {},
            icon: const Icon(Icons.arrow_forward_ios, size: 18),
          ),
        ],
      ),
    );
  }
}

class _ReviewTile extends StatelessWidget {
  const _ReviewTile({
    required this.client,
    required this.comment,
    required this.rating,
    required this.project,
  });

  final String client;
  final String comment;
  final int rating;
  final String project;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const CircleAvatar(
                backgroundColor: _softSurface,
                child: Icon(Icons.person, color: _midnightBlue),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(client, style: const TextStyle(fontWeight: FontWeight.w600)),
                    Text(project, style: const TextStyle(color: Colors.grey)),
                  ],
                ),
              ),
              Row(
                children: List.generate(
                  5,
                  (index) => Icon(
                    index < rating ? Icons.star : Icons.star_border,
                    color: _sunsetOrange,
                    size: 18,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(comment),
        ],
      ),
    );
  }
}

class _ResourcePanel extends StatelessWidget {
  const _ResourcePanel();

  @override
  Widget build(BuildContext context) {
    final items = [
      _ResourceItem(
        title: 'Checklist vệ sinh chuyên sâu',
        subtitle: 'Cập nhật ngày 15/10',
        icon: Icons.rule_folder_outlined,
      ),
      _ResourceItem(
        title: 'Hướng dẫn xử lý sự cố',
        subtitle: 'Video 5 phút',
        icon: Icons.live_help_outlined,
      ),
      _ResourceItem(
        title: 'Chính sách thưởng tháng 11',
        subtitle: 'Đọc để tối ưu thu nhập',
        icon: Icons.article_outlined,
      ),
    ];

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Tài nguyên nhanh',
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 12),
          ...items.map((item) => _ResourceTile(item: item)),
        ],
      ),
    );
  }
}

class _ResourceItem {
  const _ResourceItem({
    required this.title,
    required this.subtitle,
    required this.icon,
  });

  final String title;
  final String subtitle;
  final IconData icon;
}

class _ResourceTile extends StatelessWidget {
  const _ResourceTile({required this.item});

  final _ResourceItem item;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      contentPadding: EdgeInsets.zero,
      leading: CircleAvatar(
        backgroundColor: _softSurface,
        foregroundColor: _midnightBlue,
        child: Icon(item.icon),
      ),
      title: Text(item.title, style: const TextStyle(fontWeight: FontWeight.w600)),
      subtitle: Text(item.subtitle),
      trailing: IconButton(
        onPressed: () {},
        icon: const Icon(Icons.arrow_forward_ios, size: 16),
      ),
    );
  }
}

