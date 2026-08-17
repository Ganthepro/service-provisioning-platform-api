import { Match } from 'src/shared/decorators';
import { CreateUserDto } from 'src/users/dtos';

export class RegisterDto extends CreateUserDto {
  @Match('password', { message: 'Passwords do not match' })
  confirmPassword!: string;
}
