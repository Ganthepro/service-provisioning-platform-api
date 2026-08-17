import { PickType } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { CreateUserDto } from 'src/users/dtos/create-user.dto';

export class LoginDto extends PickType(CreateUserDto, ['email'] as const) {
  @IsString()
  @IsNotEmpty()
  password!: string;
}
