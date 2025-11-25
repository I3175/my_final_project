class UserModel {
  final int id;
  final String email;
  final String type; // 'client' or 'worker'
  final String fullName;
  final String? phone;
  final String? bio;
  final bool isActive;

  UserModel({
    required this.id,
    required this.email,
    required this.type,
    required this.fullName,
    this.phone,
    this.bio,
    required this.isActive,
  });

  factory UserModel.fromJson(Map<String, dynamic> json) {
    return UserModel(
      id: json['id'] as int,
      email: json['email'] as String,
      type: json['type'] as String,
      fullName: json['full_name'] as String,
      phone: json['phone'] as String?,
      bio: json['bio'] as String?,
      isActive: (json['is_active'] ?? 1) == 1,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'email': email,
      'type': type,
      'full_name': fullName,
      'phone': phone,
      'bio': bio,
      'is_active': isActive ? 1 : 0,
    };
  }

  bool get isClient => type == 'client';
  bool get isWorker => type == 'worker';
}

