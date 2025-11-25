import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../providers/auth_provider.dart';

const Color _darkNavy = Color(0xFF141C2D);
const Color _accentOrange = Color(0xFFFF9800);
const Color _softBackground = Color(0xFFF7F8FB);

class ClientHomeScreen extends StatefulWidget {
  const ClientHomeScreen({super.key});

  @override
  State<ClientHomeScreen> createState() => _ClientHomeScreenState();
}

class _ClientHomeScreenState extends State<ClientHomeScreen> {
  int _currentIndex = 0;

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context);
    final user = authProvider.user;

    final pages = [
      _HomeOverview(userName: user?.fullName ?? 'Taskmaster user'),
      const _ServiceSelectionView(),
      const _TaskWorkflowView(),
      const _ChatInboxView(),
      _ProfileAndFinanceView(
        fullName: user?.fullName ?? 'Jane Doe',
        email: user?.email ?? 'jane.doe@example.com',
        onLogout: authProvider.logout,
      ),
    ];

    return Scaffold(
      backgroundColor: _softBackground,
      body: SafeArea(
        child: AnimatedSwitcher(
          duration: const Duration(milliseconds: 250),
          child: pages[_currentIndex],
        ),
      ),
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          color: Colors.white,
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.05),
              offset: const Offset(0, -2),
              blurRadius: 12,
            ),
          ],
        ),
        child: BottomNavigationBar(
          currentIndex: _currentIndex,
          selectedItemColor: _darkNavy,
          unselectedItemColor: Colors.grey,
          type: BottomNavigationBarType.fixed,
          onTap: (index) {
            setState(() {
              _currentIndex = index;
            });
          },
          items: const [
            BottomNavigationBarItem(
              icon: Icon(Icons.home_rounded),
              label: 'Home',
            ),
            BottomNavigationBarItem(
              icon: Icon(Icons.category_rounded),
              label: 'Services',
            ),
            BottomNavigationBarItem(
              icon: Icon(Icons.list_alt),
              label: 'Tasks',
            ),
            BottomNavigationBarItem(
              icon: Icon(Icons.chat_bubble_outline),
              label: 'Inbox',
            ),
            BottomNavigationBarItem(
              icon: Icon(Icons.person_outline),
              label: 'Profile',
            ),
          ],
        ),
      ),
    );
  }
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle(this.title);

  final String title;

  @override
  Widget build(BuildContext context) {
    return Text(
      title,
      style: const TextStyle(
        fontSize: 18,
        fontWeight: FontWeight.w600,
      ),
    );
  }
}

class _HomeOverview extends StatelessWidget {
  const _HomeOverview({required this.userName});

  final String userName;

  @override
  Widget build(BuildContext context) {
    return CustomScrollView(
      key: const ValueKey('home'),
      slivers: [
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 8),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Hi, $userName',
                          style: const TextStyle(
                            fontSize: 22,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'Let’s find the perfect Tasker',
                          style: TextStyle(color: Colors.grey),
                        ),
                      ],
                    ),
                    const Spacer(),
                    const CircleAvatar(
                      radius: 20,
                      backgroundColor: _darkNavy,
                      child: Icon(
                        Icons.notifications_none,
                        color: Colors.white,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 20),
                Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    color: _accentOrange.withOpacity(0.12),
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: const [
                            Text(
                              'Exclusive Offers!',
                              style: TextStyle(
                                fontSize: 20,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            SizedBox(height: 6),
                            Text(
                              'Get \$500 off your first booking\nwhen you sign up today.',
                              style: TextStyle(color: _darkNavy),
                            ),
                          ],
                        ),
                      ),
                      FilledButton(
                        style: FilledButton.styleFrom(
                          backgroundColor: _darkNavy,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 16,
                            vertical: 12,
                          ),
                        ),
                        onPressed: () {},
                        child: const Text('Claim Offer'),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 24),
                TextField(
                  decoration: InputDecoration(
                    hintText: 'Search for services or Taskers',
                    prefixIcon: const Icon(Icons.search),
                    filled: true,
                    fillColor: Colors.white,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(16),
                      borderSide: BorderSide.none,
                    ),
                  ),
                ),
                const SizedBox(height: 24),
                const _SectionTitle('Categories'),
                const SizedBox(height: 12),
                SizedBox(
                  height: 100,
                  child: GridView.count(
                    crossAxisCount: 4,
                    mainAxisSpacing: 12,
                    crossAxisSpacing: 12,
                    childAspectRatio: 0.8,
                    physics: const NeverScrollableScrollPhysics(),
                    children: const [
                      _CategoryChip(icon: Icons.handyman, label: 'Repairs'),
                      _CategoryChip(icon: Icons.grass, label: 'Garden'),
                      _CategoryChip(icon: Icons.home_repair_service, label: 'Builds'),
                      _CategoryChip(icon: Icons.format_paint, label: 'Painting'),
                    ],
                  ),
                ),
                const SizedBox(height: 24),
                const _SectionTitle('Popular Services'),
                const SizedBox(height: 12),
              ],
            ),
          ),
        ),
        SliverPadding(
          padding: const EdgeInsets.symmetric(horizontal: 20),
          sliver: SliverToBoxAdapter(
            child: Column(
              children: const [
                _PopularServiceCard(
                  image: Icons.cleaning_services_outlined,
                  title: 'Deep Cleaning Service',
                  rating: '4.9 (250)',
                  description: 'Detail-oriented home cleaning pros.',
                ),
                SizedBox(height: 16),
                _PopularServiceCard(
                  image: Icons.home_repair_service_outlined,
                  title: 'General Handyman',
                  rating: '4.8 (310)',
                  description: 'Reliable fixes for everyday issues.',
                ),
              ],
            ),
          ),
        ),
        const SliverToBoxAdapter(child: SizedBox(height: 32)),
      ],
    );
  }
}

class _CategoryChip extends StatelessWidget {
  const _CategoryChip({required this.icon, required this.label});

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          CircleAvatar(
            backgroundColor: _accentOrange.withOpacity(0.15),
            child: Icon(icon, color: _accentOrange),
          ),
          const SizedBox(height: 8),
          Text(
            label,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w500),
          ),
        ],
      ),
    );
  }
}

class _PopularServiceCard extends StatelessWidget {
  const _PopularServiceCard({
    required this.image,
    required this.title,
    required this.rating,
    required this.description,
  });

  final IconData image;
  final String title;
  final String rating;
  final String description;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
      ),
      child: Row(
        children: [
          Container(
            width: 72,
            height: 72,
            decoration: BoxDecoration(
              color: _darkNavy.withOpacity(0.08),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Icon(image, size: 32, color: _darkNavy),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  rating,
                  style: const TextStyle(color: Colors.grey),
                ),
                const SizedBox(height: 6),
                Text(
                  description,
                  style: const TextStyle(color: Colors.black87),
                ),
              ],
            ),
          ),
          IconButton(
            icon: const Icon(Icons.arrow_forward_ios, size: 18),
            onPressed: () {},
          ),
        ],
      ),
    );
  }
}

class _ServiceSelectionView extends StatelessWidget {
  const _ServiceSelectionView();

  @override
  Widget build(BuildContext context) {
    final services = [
      'Home Cleaning',
      'Plumbing',
      'Electrical Repairs',
      'Gardening & Landscaping',
      'Appliance Repair',
      'Painting Services',
      'Pest Control',
      'IT Support',
    ];

    return ListView.builder(
      key: const ValueKey('services'),
      padding: const EdgeInsets.all(20),
      itemCount: services.length,
      itemBuilder: (context, index) {
        final label = services[index];
        return Container(
          margin: const EdgeInsets.only(bottom: 14),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(16),
          ),
          child: Row(
            children: [
              CircleAvatar(
                backgroundColor: _accentOrange.withOpacity(0.15),
                child: Icon(Icons.house_siding, color: _accentOrange),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Text(
                  label,
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              const Icon(Icons.chevron_right),
            ],
          ),
        );
      },
    );
  }
}

class _TaskWorkflowView extends StatelessWidget {
  const _TaskWorkflowView();

  @override
  Widget build(BuildContext context) {
    return ListView(
      key: const ValueKey('tasks'),
      padding: const EdgeInsets.all(20),
      children: const [
        _FlowStepCard(
          stepNumber: '01',
          title: 'Review Confirmed Tasks',
          child: _ConfirmedTaskCard(),
        ),
        _FlowStepCard(
          stepNumber: '02',
          title: 'Check Task Details',
          child: _TaskDetailsCard(),
        ),
        _FlowStepCard(
          stepNumber: '03',
          title: 'Set Task Price',
          child: _PriceCard(),
        ),
        _FlowStepCard(
          stepNumber: '04',
          title: 'Complete Payment',
          child: _PaymentCard(),
        ),
        _FlowStepCard(
          stepNumber: '05',
          title: 'Review Tasker',
          child: _ReviewTaskerCard(),
        ),
        _FlowStepCard(
          stepNumber: '06',
          title: 'Review Client',
          child: _ReviewClientCard(),
        ),
      ],
    );
  }
}

class _FlowStepCard extends StatelessWidget {
  const _FlowStepCard({
    required this.stepNumber,
    required this.title,
    required this.child,
  });

  final String stepNumber;
  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 18),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Step $stepNumber',
            style: const TextStyle(
              color: Colors.grey,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            title,
            style: const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 16),
          child,
        ],
      ),
    );
  }
}

class _ConfirmedTaskCard extends StatelessWidget {
  const _ConfirmedTaskCard();

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: _softBackground,
            borderRadius: BorderRadius.circular(16),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Website Redesign',
                style: TextStyle(fontWeight: FontWeight.w600, fontSize: 16),
              ),
              const SizedBox(height: 6),
              const Text('Aurora Digital · Due: 15 Mar 2024'),
              const SizedBox(height: 12),
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 6,
                    ),
                    decoration: BoxDecoration(
                      color: _darkNavy,
                      borderRadius: BorderRadius.circular(24),
                    ),
                    child: const Text(
                      'Confirmed',
                      style: TextStyle(color: Colors.white),
                    ),
                  ),
                  const Spacer(),
                  FilledButton.tonalIcon(
                    onPressed: () {},
                    icon: const Icon(Icons.chat_outlined),
                    label: const Text('Message Client'),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        OutlinedButton.icon(
          onPressed: () {},
          icon: const Icon(Icons.price_change),
          label: const Text('Set Price'),
        ),
      ],
    );
  }
}

class _TaskDetailsCard extends StatelessWidget {
  const _TaskDetailsCard();

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: _softBackground,
            borderRadius: BorderRadius.circular(20),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: const [
              _SectionTitle('Home Cleaning Service'),
              SizedBox(height: 8),
              _Badge(label: 'Urgent', color: Colors.redAccent),
              SizedBox(height: 12),
              Text(
                'Detailed cleaning of a 2-bedroom apartment including kitchen, vacuuming all carpets, and sanitizing high-touch surfaces.',
              ),
              SizedBox(height: 16),
              Row(
                children: [
                  Icon(Icons.calendar_today, size: 18),
                  SizedBox(width: 8),
                  Text('Wednesday, Oct 23 · 2:00 - 5:00 PM'),
                ],
              ),
              SizedBox(height: 12),
              Row(
                children: [
                  CircleAvatar(
                    radius: 24,
                    backgroundColor: Colors.white,
                    child: Icon(Icons.person, color: _darkNavy),
                  ),
                  SizedBox(width: 12),
                  Expanded(
                    child: Text('Alice Johnson · 4.9 (185 reviews)'),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        FilledButton(
          onPressed: () {},
          style: FilledButton.styleFrom(
            backgroundColor: _accentOrange,
            foregroundColor: Colors.white,
          ),
          child: const Text('Confirm & Pay'),
        ),
      ],
    );
  }
}

class _PriceCard extends StatelessWidget {
  const _PriceCard();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: _softBackground),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Develop Landing Page',
            style: TextStyle(fontWeight: FontWeight.w600, fontSize: 16),
          ),
          const SizedBox(height: 6),
          const Text('Suggested price: \$500 - \$700'),
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: BoxDecoration(
              color: _softBackground,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Row(
              children: const [
                Text(
                  '\$650.00 USD',
                  style: TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                Spacer(),
                Icon(Icons.expand_more),
              ],
            ),
          ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: () {},
            style: FilledButton.styleFrom(
              backgroundColor: _darkNavy,
              foregroundColor: Colors.white,
            ),
            child: const Text('Confirm Price'),
          ),
        ],
      ),
    );
  }
}

class _PaymentCard extends StatelessWidget {
  const _PaymentCard();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            '\$125.00',
            style: TextStyle(
              fontSize: 32,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 6),
          const Text('Deep Cleaning for 3-Bedroom Apartment'),
          const SizedBox(height: 20),
          const Text(
            'Payment Details',
            style: TextStyle(fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 8),
          const _PaymentDetailRow(label: 'Service Fee', value: '\$110.00'),
          const _PaymentDetailRow(label: 'Platform Fee', value: '\$10.00'),
          const _PaymentDetailRow(label: 'Taxes', value: '\$5.00'),
          const Divider(height: 32),
          const _PaymentDetailRow(
            label: 'Total Amount',
            value: '\$125.00',
            valueStyle: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 12),
          const Text(
            'Select Payment Method',
            style: TextStyle(fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 12),
          const _PaymentMethodTile(
            icon: Icons.credit_card,
            title: 'Visa **** 1234',
            subtitle: 'Expires 12/26',
            isSelected: true,
          ),
          const _PaymentMethodTile(
            icon: Icons.credit_card,
            title: 'MasterCard **** 5678',
            subtitle: 'Expires 10/25',
          ),
          const _PaymentMethodTile(
            icon: Icons.account_balance_wallet_outlined,
            title: 'PayPal',
            subtitle: 'john.doe@example.com',
          ),
          const SizedBox(height: 16),
          OutlinedButton.icon(
            onPressed: () {},
            icon: const Icon(Icons.add),
            label: const Text('Add New Payment Method'),
          ),
          const SizedBox(height: 12),
          FilledButton(
            onPressed: () {},
            style: FilledButton.styleFrom(
              backgroundColor: _accentOrange,
              foregroundColor: Colors.white,
            ),
            child: const Text('Pay Now'),
          ),
        ],
      ),
    );
  }
}

class _PaymentDetailRow extends StatelessWidget {
  const _PaymentDetailRow({
    required this.label,
    required this.value,
    this.valueStyle,
  });

  final String label;
  final String value;
  final TextStyle? valueStyle;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Text(label, style: const TextStyle(color: Colors.grey)),
          const Spacer(),
          Text(
            value,
            style: valueStyle ??
                const TextStyle(fontWeight: FontWeight.w600),
          ),
        ],
      ),
    );
  }
}

class _PaymentMethodTile extends StatelessWidget {
  const _PaymentMethodTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    this.isSelected = false,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final bool isSelected;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isSelected ? _accentOrange : _softBackground,
          width: isSelected ? 2 : 1,
        ),
      ),
      child: Row(
        children: [
          CircleAvatar(
            backgroundColor: _softBackground,
            child: Icon(icon, color: _darkNavy),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 2),
                Text(subtitle, style: const TextStyle(color: Colors.grey)),
              ],
            ),
          ),
          Icon(
            isSelected ? Icons.radio_button_checked : Icons.radio_button_off,
            color: isSelected ? _accentOrange : Colors.grey,
          ),
        ],
      ),
    );
  }
}

class _ReviewTaskerCard extends StatelessWidget {
  const _ReviewTaskerCard();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: _softBackground,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: const [
              CircleAvatar(
                radius: 26,
                backgroundColor: Colors.white,
                child: Icon(Icons.person, color: _darkNavy),
              ),
              SizedBox(width: 12),
              Text(
                'Alice Johnson',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: List.generate(
              5,
              (index) => Padding(
                padding: const EdgeInsets.only(right: 4),
                child: Icon(
                  index < 4 ? Icons.star : Icons.star_border,
                  color: Colors.amber,
                ),
              ),
            ),
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: const [
              _Badge(label: 'Punctual'),
              _Badge(label: 'Friendly'),
              _Badge(label: 'Efficient'),
              _Badge(label: 'Professional', isHighlighted: true),
              _Badge(label: 'Great Communicator'),
            ],
          ),
          const SizedBox(height: 16),
          const Text(
            'Alice was incredibly punctual and completed the task faster than expected. Highly recommend!',
          ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: () {},
            style: FilledButton.styleFrom(
              backgroundColor: _accentOrange,
              foregroundColor: Colors.white,
            ),
            child: const Text('Submit Review'),
          ),
        ],
      ),
    );
  }
}

class _ReviewClientCard extends StatelessWidget {
  const _ReviewClientCard();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(20),
        color: Colors.white,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Reviewing for task: Website Redesign Project\nClient: Sarah Jenkins',
          ),
          const SizedBox(height: 16),
          Row(
            children: List.generate(
              5,
              (index) => const Icon(
                Icons.star_border,
                color: Colors.amber,
                size: 28,
              ),
            ),
          ),
          const SizedBox(height: 12),
          const Text('Recommendations'),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            children: const [
              _Badge(label: 'Professional', isHighlighted: true),
              _Badge(label: 'Good Communicator'),
              _Badge(label: 'Organized'),
              _Badge(label: 'Clear Requirements'),
              _Badge(label: 'Fair Feedback'),
            ],
          ),
          const SizedBox(height: 16),
          const Text('Client Characteristics'),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            children: const [
              _Badge(label: 'On-time'),
              _Badge(label: 'Responsive', isHighlighted: true),
              _Badge(label: 'Collaborative'),
              _Badge(label: 'Creative'),
              _Badge(label: 'Problem Solver'),
              _Badge(label: 'Detailed'),
            ],
          ),
          const SizedBox(height: 16),
          TextField(
            maxLines: 3,
            decoration: InputDecoration(
              hintText: 'Share your detailed feedback...',
              filled: true,
              fillColor: _softBackground,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(16),
                borderSide: BorderSide.none,
              ),
            ),
          ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: () {},
            style: FilledButton.styleFrom(
              backgroundColor: _darkNavy,
              foregroundColor: Colors.white,
            ),
            child: const Text('Submit Review'),
          ),
        ],
      ),
    );
  }
}

class _Badge extends StatelessWidget {
  const _Badge({
    required this.label,
    this.color = _softBackground,
    this.isHighlighted = false,
  });

  final String label;
  final Color color;
  final bool isHighlighted;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: isHighlighted ? _darkNavy : color,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 12,
          color: isHighlighted ? Colors.white : _darkNavy,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}

class _ChatInboxView extends StatelessWidget {
  const _ChatInboxView();

  @override
  Widget build(BuildContext context) {
    final messages = [
      _ChatMessage(time: '10:00 AM', isSender: false),
      _ChatMessage(time: '10:02 AM', isSender: true),
      _ChatMessage(time: '10:05 AM', isSender: false),
      _ChatMessage(time: '10:07 AM', isSender: true),
      _ChatMessage(time: '10:10 AM', isSender: false),
      _ChatMessage(time: '10:12 AM', isSender: true),
      _ChatMessage(time: '10:15 AM', isSender: false),
    ];

    return Column(
      key: const ValueKey('chat'),
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
          child: Row(
            children: const [
              Icon(Icons.arrow_back_ios, size: 18),
              SizedBox(width: 12),
              Expanded(
                child: Text(
                  'Alex Johnson',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              Icon(Icons.more_vert),
            ],
          ),
        ),
        const Divider(height: 1),
        Expanded(
          child: ListView.builder(
            padding: const EdgeInsets.all(20),
            itemCount: messages.length,
            itemBuilder: (context, index) {
              final message = messages[index];
              return Align(
                alignment: message.isSender
                    ? Alignment.centerRight
                    : Alignment.centerLeft,
                child: Container(
                  margin: const EdgeInsets.only(bottom: 12),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 18,
                    vertical: 12,
                  ),
                  decoration: BoxDecoration(
                    color: message.isSender ? _darkNavy : Colors.white,
                    borderRadius: BorderRadius.only(
                      topLeft: const Radius.circular(18),
                      topRight: const Radius.circular(18),
                      bottomLeft: Radius.circular(message.isSender ? 18 : 4),
                      bottomRight: Radius.circular(message.isSender ? 4 : 18),
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withOpacity(0.04),
                        blurRadius: 8,
                      ),
                    ],
                  ),
                  child: Text(
                    message.time,
                    style: TextStyle(
                      color: message.isSender ? Colors.white : _darkNavy,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              );
            },
          ),
        ),
        Padding(
          padding: const EdgeInsets.all(20),
          child: Row(
            children: [
              IconButton(
                onPressed: () {},
                icon: const Icon(Icons.add_circle_outline),
              ),
              Expanded(
                child: TextField(
                  decoration: InputDecoration(
                    hintText: 'Type your message...',
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(28),
                      borderSide: BorderSide.none,
                    ),
                    filled: true,
                    fillColor: Colors.white,
                  ),
                ),
              ),
              const SizedBox(width: 12),
              FloatingActionButton.small(
                backgroundColor: _darkNavy,
                foregroundColor: Colors.white,
                onPressed: () {},
                child: const Icon(Icons.send),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _ChatMessage {
  const _ChatMessage({required this.time, required this.isSender});

  final String time;
  final bool isSender;
}

class _ProfileAndFinanceView extends StatelessWidget {
  const _ProfileAndFinanceView({
    required this.fullName,
    required this.email,
    required this.onLogout,
  });

  final String fullName;
  final String email;
  final Future<void> Function() onLogout;

  @override
  Widget build(BuildContext context) {
    return ListView(
      key: const ValueKey('profile'),
      padding: const EdgeInsets.all(20),
      children: [
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(20),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const CircleAvatar(
                    radius: 32,
                    backgroundColor: _softBackground,
                    child: Icon(Icons.person, size: 32, color: _darkNavy),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          fullName,
                          style: const TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        Text(
                          email,
                          style: const TextStyle(color: Colors.grey),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: onLogout,
                    icon: const Icon(Icons.logout),
                  ),
                ],
              ),
              const SizedBox(height: 20),
              Row(
                children: const [
                  _ProfileStat(title: 'Rating', value: '4.8'),
                  _ProfileStat(title: 'Tasks', value: '127'),
                  _ProfileStat(title: 'Revenue', value: '\$25,400'),
                ],
              ),
              const SizedBox(height: 20),
              _ProfileActionTile(
                icon: Icons.edit,
                label: 'Edit Profile Details',
                onTap: () {},
              ),
              _ProfileActionTile(
                icon: Icons.home_repair_service,
                label: 'Change Services',
                onTap: () {},
              ),
              _ProfileActionTile(
                icon: Icons.account_balance_wallet_outlined,
                label: 'Wallet',
                onTap: () {},
              ),
              _ProfileActionTile(
                icon: Icons.receipt_long_outlined,
                label: 'App Fee',
                onTap: () {},
              ),
              _ProfileActionTile(
                icon: Icons.archive_outlined,
                label: 'Archived Tasks',
                onTap: () {},
              ),
              _ProfileActionTile(
                icon: Icons.support_agent,
                label: 'Support',
                onTap: () {},
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: _accentOrange.withOpacity(0.08),
            borderRadius: BorderRadius.circular(20),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: const [
                  Icon(Icons.group_add, color: _accentOrange),
                  SizedBox(width: 8),
                  Text(
                    'Refer a Friend',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              const Text('Friends Referred: 12'),
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Row(
                  children: const [
                    Text(
                      'TASKMASTER2024',
                      style: TextStyle(
                        fontWeight: FontWeight.w700,
                        letterSpacing: 1.2,
                      ),
                    ),
                    Spacer(),
                    Icon(Icons.copy),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              const Text('How it works'),
              const SizedBox(height: 8),
              const Text('• Share your unique referral code.'),
              const Text('• Friends receive a discount on their first service.'),
              const Text('• You earn credit after their first task!'),
              const SizedBox(height: 12),
              Wrap(
                spacing: 12,
                runSpacing: 12,
                children: const [
                  _ReferralButton(label: 'SMS', icon: Icons.sms_outlined),
                  _ReferralButton(label: 'Email', icon: Icons.email_outlined),
                  _ReferralButton(label: 'WhatsApp', icon: Icons.chat),
                  _ReferralButton(label: 'More', icon: Icons.share),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(20),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: const [
                  Icon(Icons.account_balance_wallet_outlined),
                  SizedBox(width: 8),
                  Text(
                    'Financials',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: _softBackground,
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Row(
                  children: const [
                    Expanded(
                      child: _FinanceMetric(
                        label: 'Total Revenue',
                        value: '\$8,500.75',
                        subtitle: 'Earnings from all tasks',
                      ),
                    ),
                    SizedBox(width: 12),
                    Expanded(
                      child: _FinanceMetric(
                        label: 'Paid Out',
                        value: '\$7,250.20',
                        subtitle: 'Funds transferred to you',
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              const _SectionTitle('Transaction History'),
              const SizedBox(height: 12),
              const _TransactionTile(
                title: 'Website Redesign Project',
                amount: '\$1,500.00',
                date: '2023-10-26',
                status: 'Paid',
              ),
              const _TransactionTile(
                title: 'Mobile App Development',
                amount: '\$2,500.00',
                date: '2023-10-20',
                status: 'Paid',
              ),
              const _TransactionTile(
                title: 'Content Marketing Campaign',
                amount: '\$800.00',
                date: '2023-10-15',
                status: 'Pending',
              ),
              const _TransactionTile(
                title: 'UI/UX Design Consultation',
                amount: '\$500.00',
                date: '2023-10-10',
                status: 'Paid',
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _ProfileStat extends StatelessWidget {
  const _ProfileStat({required this.title, required this.value});

  final String title;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Column(
        children: [
          Text(
            value,
            style: const TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 4),
          Text(title, style: const TextStyle(color: Colors.grey)),
        ],
      ),
    );
  }
}

class _ProfileActionTile extends StatelessWidget {
  const _ProfileActionTile({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      contentPadding: EdgeInsets.zero,
      leading: CircleAvatar(
        backgroundColor: _softBackground,
        child: Icon(icon, color: _darkNavy),
      ),
      title: Text(label),
      trailing: const Icon(Icons.chevron_right),
      onTap: onTap,
    );
  }
}

class _ReferralButton extends StatelessWidget {
  const _ReferralButton({required this.label, required this.icon});

  final String label;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return OutlinedButton.icon(
      onPressed: () {},
      icon: Icon(icon),
      label: Text(label),
      style: OutlinedButton.styleFrom(
        foregroundColor: _darkNavy,
        side: const BorderSide(color: _darkNavy),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      ),
    );
  }
}

class _FinanceMetric extends StatelessWidget {
  const _FinanceMetric({
    required this.label,
    required this.value,
    required this.subtitle,
  });

  final String label;
  final String value;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: const TextStyle(color: Colors.grey)),
        const SizedBox(height: 4),
        Text(
          value,
          style: const TextStyle(
            fontSize: 20,
            fontWeight: FontWeight.bold,
          ),
        ),
        const SizedBox(height: 4),
        Text(subtitle, style: const TextStyle(color: Colors.grey)),
      ],
    );
  }
}

class _TransactionTile extends StatelessWidget {
  const _TransactionTile({
    required this.title,
    required this.amount,
    required this.date,
    required this.status,
  });

  final String title;
  final String amount;
  final String date;
  final String status;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: _softBackground,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        children: [
          const Icon(Icons.receipt_long_outlined),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 4),
                Text(date, style: const TextStyle(color: Colors.grey)),
              ],
            ),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                amount,
                style: const TextStyle(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 4),
              Text(
                status,
                style: TextStyle(
                  color: status == 'Pending'
                      ? Colors.orange
                      : Colors.green,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

