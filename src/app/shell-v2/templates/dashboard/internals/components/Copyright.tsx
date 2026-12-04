import Link from '@mui/material/Link';
import type { TypographyProps } from '@mui/material/Typography';
import Typography from '@mui/material/Typography';

// The source types these props as any; the port types them as the
// Typography props they are spread into, behaviour unchanged.
export default function Copyright(props: TypographyProps) {
  return (
    <Typography
      variant="body2"
      align="center"
      {...props}
      sx={[
        {
          color: 'text.secondary',
        },
        ...(Array.isArray(props.sx) ? props.sx : [props.sx]),
      ]}
    >
      {'Copyright © '}
      <Link color="inherit" href="https://mui.com/">
        Sitemark
      </Link>{' '}
      {new Date().getFullYear()}
      {'.'}
    </Typography>
  );
}
