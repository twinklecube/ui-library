import type {ReactNode} from 'react';
import {ChipType} from "./types";
import {ChipWrapper} from "./style";
import {Icon} from "../icon/Icon";

interface Props {
    children: ReactNode;
    type?: ChipType;
    error?: boolean;
    active?: boolean;
}

export const Chip = ({
    children,
    type=ChipType.DEFAULT,
    error,
    active
}: Props) => {
    return (
            <ChipWrapper $error={error} $active={active}>
                {children}
                {type === ChipType.ICON && <Icon />}
            </ChipWrapper>
    );
};
