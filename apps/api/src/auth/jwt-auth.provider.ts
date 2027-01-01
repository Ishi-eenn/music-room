import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { UsersService, type User } from '../users/users.service.js';

@Injectable()
export class JwtAuth extends JwtBearerProvider<User> {
  constructor(
    private readonly users: UsersService,
    registry: AuthenticationRegistry,
  ) {
    super({ realm: 'music-room' });
    registry.registerProvider(this);
  }

  // 署名と期限の確認後に呼ばれる。退会済みならnullで拒否する
  validate({ sub }: JwtClaims) {
    return sub ? this.users.findById(sub) : null;
  }
}
