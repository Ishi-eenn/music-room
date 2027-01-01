import { PasswordHasher } from '@nestjs/authentication';
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { UsersService } from '../users/users.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly hasher: PasswordHasher,
  ) {}

  async register(email: string, password: string): Promise<string> {
    const user = await this.users.create(
      email,
      await this.hasher.hash(password),
    );
    if (!user) throw new ConflictException('Email already registered');
    return user.id;
  }

  async verify(email: string, password: string): Promise<string> {
    const found = await this.users.findCredentials(email);
    // 未登録でも照合を行い、応答時間から登録の有無を推測されないようにする
    const valid = await this.hasher.verify(password, found?.passwordHash);
    if (!found || !valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return found.id;
  }
}
