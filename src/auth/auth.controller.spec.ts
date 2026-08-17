import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthResponseDto, LoginDto, RegisterDto } from './dtos';
import { UserResponseDto } from 'src/users/dtos';
import { Role } from 'src/shared/enum/role.enum';

const USER_ID = '507f1f77bcf86cd799439011';
const PASSWORD = 'P@ssw0rd!';

const storedUser = {
  id: USER_ID,
  email: 'john.doe@example.com',
  password: '$argon2id$v=19$m=65536,t=3,p=4$hash',
  firstname: 'John',
  lastname: 'Doe',
  role: Role.User,
  createdAt: new Date('2026-07-21T00:00:00.000Z'),
};

const authData = {
  accessToken: 'access.jwt',
  refreshToken: 'refresh.jwt',
  user: storedUser,
};

const registerDto: RegisterDto = {
  email: storedUser.email,
  password: PASSWORD,
  confirmPassword: PASSWORD,
  firstname: 'John',
  lastname: 'Doe',
};

const loginDto: LoginDto = {
  email: storedUser.email,
  password: PASSWORD,
};

describe('AuthController', () => {
  let controller: AuthController;

  const serviceMock = {
    register: jest.fn(),
    login: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    serviceMock.register.mockResolvedValue(authData);
    serviceMock.login.mockResolvedValue(authData);

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: serviceMock }],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('register', () => {
    it('delegates to the service and returns an AuthResponseDto', async () => {
      const result = await controller.register(registerDto);

      expect(serviceMock.register).toHaveBeenCalledWith(registerDto);
      expect(result).toBeInstanceOf(AuthResponseDto);
      expect(result).toMatchObject({
        accessToken: 'access.jwt',
        refreshToken: 'refresh.jwt',
      });
    });

    it('maps the user through UserResponseDto', async () => {
      const result = await controller.register(registerDto);

      expect(result.user).toBeInstanceOf(UserResponseDto);
      expect(result.user).toMatchObject({
        _id: USER_ID,
        email: storedUser.email,
        firstname: 'John',
        lastname: 'Doe',
      });
    });

    // UserResponseDto is what keeps the hash out of the response body.
    it('never returns the password hash', async () => {
      const result = await controller.register(registerDto);

      expect(result.user).not.toHaveProperty('password');
      expect(JSON.stringify(result)).not.toContain('argon2');
    });

    it('propagates a duplicate-email conflict', async () => {
      const error = new ConflictException('Email already exists');
      serviceMock.register.mockRejectedValueOnce(error);

      await expect(controller.register(registerDto)).rejects.toBe(error);
    });
  });

  describe('login', () => {
    it('delegates to the service and returns an AuthResponseDto', async () => {
      const result = await controller.login(loginDto);

      expect(serviceMock.login).toHaveBeenCalledWith(loginDto);
      expect(result).toBeInstanceOf(AuthResponseDto);
      expect(result).toMatchObject({
        accessToken: 'access.jwt',
        refreshToken: 'refresh.jwt',
      });
    });

    it('never returns the password hash', async () => {
      const result = await controller.login(loginDto);

      expect(result.user).not.toHaveProperty('password');
      expect(JSON.stringify(result)).not.toContain('argon2');
    });

    it('propagates invalid credentials', async () => {
      const error = new BadRequestException('Invalid credentials');
      serviceMock.login.mockRejectedValueOnce(error);

      await expect(controller.login(loginDto)).rejects.toBe(error);
    });

    // The handler takes LoginDto, so a caller signing in sends only these two
    // fields — a RegisterDto here would make every login fail validation on the
    // absent confirmPassword.
    it('accepts a body of email and password alone', async () => {
      await controller.login({ email: storedUser.email, password: PASSWORD });

      expect(serviceMock.login).toHaveBeenCalledWith({
        email: storedUser.email,
        password: PASSWORD,
      });
    });
  });
});
