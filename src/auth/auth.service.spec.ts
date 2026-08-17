import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { hash } from 'argon2';
import { AuthService } from './auth.service';
import { RegisterDto } from './dtos';
import { UsersService } from 'src/users/users.service';
import { Role } from 'src/shared/enum/role.enum';
import { GLOBAL_CONFIG } from 'src/shared/constants/global-config.constant';

const USER_ID = '507f1f77bcf86cd799439011';
const PASSWORD = 'P@ssw0rd!';
const ACCESS_SECRET = 'access-secret';
const REFRESH_SECRET = 'refresh-secret';

const registerDto: RegisterDto = {
  email: 'john.doe@example.com',
  password: PASSWORD,
  confirmPassword: PASSWORD,
  firstname: 'John',
  lastname: 'Doe',
};

describe('AuthService', () => {
  let service: AuthService;
  // A real argon2 hash of PASSWORD, so `verify` is exercised rather than stubbed.
  let passwordHash: string;
  let storedUser: Record<string, unknown>;

  const usersServiceMock = {
    findOne: jest.fn(),
    create: jest.fn(),
  };

  const jwtServiceMock = {
    signAsync: jest.fn(),
  };

  const configServiceMock = {
    getOrThrow: jest.fn(),
  };

  /** How the real UsersService reports a miss: it `.orFail()`s, never returns null. */
  const userNotFound = () => new NotFoundException('User not found');

  /** The payload `usersService.create` was called with, typed for the linter. */
  const createPayload = () =>
    (usersServiceMock.create.mock.calls as Record<string, string>[][])[0][0];

  /** The error a call rejected with, typed — `.catch(e => e)` widens to a union. */
  const rejectionOf = async (call: () => Promise<unknown>): Promise<Error> => {
    let caught: Error | undefined;
    try {
      await call();
    } catch (error) {
      caught = error as Error;
    }
    if (!caught)
      throw new Error('expected the call to reject, but it resolved');
    return caught;
  };

  beforeAll(async () => {
    passwordHash = await hash(PASSWORD);
  });

  beforeEach(async () => {
    jest.clearAllMocks();

    storedUser = {
      id: USER_ID,
      email: registerDto.email,
      password: passwordHash,
      firstname: 'John',
      lastname: 'Doe',
      role: Role.User,
      createdAt: new Date('2026-07-21T00:00:00.000Z'),
    };

    usersServiceMock.create.mockResolvedValue(storedUser);
    jwtServiceMock.signAsync.mockImplementation(
      (_payload: unknown, options: { secret: string }) =>
        Promise.resolve(
          options.secret === ACCESS_SECRET ? 'access.jwt' : 'refresh.jwt',
        ),
    );
    configServiceMock.getOrThrow.mockImplementation((key: string) =>
      key === GLOBAL_CONFIG.JWT_ACCESS_SECRET
        ? ACCESS_SECRET
        : REFRESH_SECRET,
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersServiceMock },
        { provide: JwtService, useValue: jwtServiceMock },
        { provide: ConfigService, useValue: configServiceMock },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('register', () => {
    // UsersService.findOne throws rather than returning null for a new email, so
    // a naive truthiness check would make every sign-up fail with 404.
    it('creates the user when the email is not taken', async () => {
      usersServiceMock.findOne.mockRejectedValue(userNotFound());

      const result = await service.register(registerDto);

      expect(usersServiceMock.create).toHaveBeenCalledTimes(1);
      expect(result.user).toBe(storedUser);
    });

    it('rejects an email that already exists', async () => {
      usersServiceMock.findOne.mockResolvedValue(storedUser);

      await expect(service.register(registerDto)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(usersServiceMock.create).not.toHaveBeenCalled();
    });

    it('stores a hash, never the plaintext password', async () => {
      usersServiceMock.findOne.mockRejectedValue(userNotFound());

      await service.register(registerDto);

      expect(createPayload().password).not.toBe(PASSWORD);
      expect(createPayload().password).toMatch(/^\$argon2/);
    });

    // confirmPassword exists only to be validated against password; it is not a
    // field on the User model.
    it('does not pass confirmPassword through to the model', async () => {
      usersServiceMock.findOne.mockRejectedValue(userNotFound());

      await service.register(registerDto);

      expect(Object.keys(createPayload())).toEqual(
        expect.not.arrayContaining(['confirmPassword']),
      );
    });

    it('returns both tokens for the new user', async () => {
      usersServiceMock.findOne.mockRejectedValue(userNotFound());

      const result = await service.register(registerDto);

      expect(result).toMatchObject({
        accessToken: 'access.jwt',
        refreshToken: 'refresh.jwt',
      });
      expect(jwtServiceMock.signAsync).toHaveBeenCalledWith(
        { id: USER_ID },
        expect.anything(),
      );
    });

    // Only a "not found" means the email is free; anything else is a real fault
    // and must not be read as one.
    it('propagates a lookup failure that is not a missing user', async () => {
      const error = new InternalServerErrorException('mongo down');
      usersServiceMock.findOne.mockRejectedValue(error);

      await expect(service.register(registerDto)).rejects.toBe(error);
      expect(usersServiceMock.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    const loginDto = { email: registerDto.email, password: PASSWORD };

    it('returns tokens and the user for correct credentials', async () => {
      usersServiceMock.findOne.mockResolvedValue(storedUser);

      const result = await service.login(loginDto);

      expect(result).toMatchObject({
        accessToken: 'access.jwt',
        refreshToken: 'refresh.jwt',
      });
      expect(result.user).toBe(storedUser);
    });

    it('rejects a wrong password', async () => {
      usersServiceMock.findOne.mockResolvedValue(storedUser);

      await expect(
        service.login({ ...loginDto, password: 'WrongP@ss1!' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects an unknown email', async () => {
      usersServiceMock.findOne.mockRejectedValue(userNotFound());

      await expect(service.login(loginDto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    // The two failures must be indistinguishable, or the endpoint becomes a way
    // to discover which addresses are registered.
    it('gives the same error whether the email or the password was wrong', async () => {
      usersServiceMock.findOne.mockRejectedValue(userNotFound());
      const unknownEmail = await rejectionOf(() => service.login(loginDto));

      usersServiceMock.findOne.mockResolvedValue(storedUser);
      const wrongPassword = await rejectionOf(() =>
        service.login({ ...loginDto, password: 'WrongP@ss1!' }),
      );

      expect(unknownEmail).toBeInstanceOf(BadRequestException);
      expect(wrongPassword).toBeInstanceOf(BadRequestException);
      expect(unknownEmail.message).toBe(wrongPassword.message);
    });

    it('propagates a lookup failure that is not a missing user', async () => {
      const error = new InternalServerErrorException('mongo down');
      usersServiceMock.findOne.mockRejectedValue(error);

      await expect(service.login(loginDto)).rejects.toBe(error);
    });
  });

  describe('token generation', () => {
    it('signs the access token with the access secret and a 1h lifetime', async () => {
      await service.generateAccessToken(USER_ID, Role.User);

      expect(configServiceMock.getOrThrow).toHaveBeenCalledWith(
        GLOBAL_CONFIG.JWT_ACCESS_SECRET,
      );
      expect(jwtServiceMock.signAsync).toHaveBeenCalledWith(
        { id: USER_ID, role: Role.User },
        { secret: ACCESS_SECRET, expiresIn: '1h' },
      );
    });

    it('signs the refresh token with the refresh secret and a 3d lifetime', async () => {
      await service.generateRefreshToken(USER_ID);

      expect(configServiceMock.getOrThrow).toHaveBeenCalledWith(
        GLOBAL_CONFIG.JWT_REFRESH_SECRET,
      );
      expect(jwtServiceMock.signAsync).toHaveBeenCalledWith(
        { id: USER_ID },
        { secret: REFRESH_SECRET, expiresIn: '3d' },
      );
    });

    // Different secrets are the point: a refresh token must not pass as an access
    // token, so the two must never be signed with the same key.
    it('uses two distinct secrets', async () => {
      await service.generateAccessToken(USER_ID, Role.User);
      await service.generateRefreshToken(USER_ID);

      const [accessCall, refreshCall] = jwtServiceMock.signAsync.mock.calls as [
        [unknown, { secret: string }],
        [unknown, { secret: string }],
      ];
      expect(accessCall[1].secret).not.toBe(refreshCall[1].secret);
    });

    // getOrThrow, not get: an unset secret must fail loudly at the call site
    // rather than reaching jsonwebtoken as `undefined`.
    it('fails when a secret is not configured', async () => {
      configServiceMock.getOrThrow.mockImplementation(() => {
        throw new Error('Configuration key does not exist');
      });

      await expect(service.generateAccessToken(USER_ID, Role.User)).rejects.toThrow(
        'Configuration key does not exist',
      );
      expect(jwtServiceMock.signAsync).not.toHaveBeenCalled();
    });
  });
});
