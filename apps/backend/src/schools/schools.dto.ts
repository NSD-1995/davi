export class CreateSchoolDto {
  postalCode?:string;
  contactPerson?:string;
  adminPhone?:string;
  name!: string;
  shortName!: string;
  programs!: string[];
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  phone?: string;
  landline?: string;
  email?: string;
  website?: string;
  adminEmail!: string;
  adminFirstName?: string;
  adminLastName?: string;
}

export class UpdateSchoolDto {
  postalCode?:string;
  contactPerson?:string;
  name?: string;
  shortName?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  phone?: string;
  landline?: string;
  email?: string;
  website?: string;
  adminEmail?: string;
  adminFirstName?: string;
  adminLastName?: string;
}

export class CreateSchoolProfileOptionDto {
  key!: string;
  label!: string;
  type?: string;
  description?: string;
  isRequired?: boolean;
  isActive?: boolean;
}

export class UpdateSchoolProfileOptionDto {
  key?: string;
  label?: string;
  type?: string;
  description?: string;
  isRequired?: boolean;
  isActive?: boolean;
}

export class AddUserProfileOptionDto {
  optionId?: string;
  key?: string;
  value?: string;
}
