import { forwardRef } from 'react'
import type { NoticeData } from '../types'
import { formatCurrency } from '../utils/tuition'

interface TuitionNoticeTemplateProps {
  data: NoticeData
}

export const TuitionNoticeTemplate = forwardRef<HTMLDivElement, TuitionNoticeTemplateProps>(
  function TuitionNoticeTemplate({ data }, ref) {
    const qrPx = data.qrSize === 'sm' ? 140 : data.qrSize === 'lg' ? 220 : 178
    const showQr = data.paymentDisplayMode === 'qr_image' && Boolean(data.qrImageDataUrl)
    const showBank =
      data.paymentDisplayMode === 'bank_text' && Boolean(data.bankInfoText.trim())

    return (
      <div
        ref={ref}
        className="tuition-notice-serif select-text"
        style={{
          width: '820px',
          background: 'linear-gradient(155deg, #f6f6f3 0%, #efeee9 55%, #eae9e4 100%)',
          color: '#111111',
          padding: '32px 26px 34px 26px',
          boxSizing: 'border-box',
          lineHeight: 1.35,
          borderRadius: '2px',
        }}
      >
        <div
          style={{
            textAlign: 'center',
            fontSize: '25px',
            fontWeight: 700,
            letterSpacing: '0.2px',
          }}
        >
          {data.centerName}
        </div>

        <div
          style={{
            textAlign: 'center',
            fontSize: '23px',
            fontWeight: 400,
            marginTop: '4px',
          }}
        >
          {data.address}
        </div>

        <div
          style={{
            textAlign: 'center',
            fontSize: '26px',
            fontWeight: 700,
            marginTop: '6px',
          }}
        >
          THÔNG BÁO
        </div>

        <div
          style={{
            textAlign: 'center',
            fontSize: '24px',
            fontWeight: 700,
            marginTop: '14px',
          }}
        >
          V/v: Thu học phí tháng {data.month} / {data.year}
        </div>

        <div
          style={{
            fontSize: '24px',
            fontWeight: 700,
            marginTop: '10px',
            marginBottom: '8px',
            paddingLeft: '54px',
          }}
        >
          Kính gửi: Quý phụ huynh học sinh lớp {data.subject}
        </div>

        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            tableLayout: 'fixed',
          }}
        >
          <tbody>
            <tr>
              <td
                style={{
                  width: '36.5%',
                  border: '1.5px solid #222222',
                  padding: '16px 14px',
                  fontSize: '23px',
                  fontWeight: 700,
                  textAlign: 'left',
                  verticalAlign: 'top',
                  height: '92px',
                }}
              >
                THÁNG {data.month}/{data.year}
              </td>
              <td
                style={{
                  width: '63.5%',
                  border: '1.5px solid #222222',
                  padding: '16px 16px',
                  fontSize: '24px',
                  fontWeight: 700,
                  verticalAlign: 'middle',
                }}
              >
                HỌC SINH : {data.studentName.toUpperCase()}
              </td>
            </tr>

            <tr>
              <td
                style={{
                  border: '1.5px solid #222222',
                  padding: '14px 12px',
                  fontSize: '23px',
                  fontWeight: 700,
                  textAlign: 'center',
                  verticalAlign: 'middle',
                }}
              >
                {data.unitPriceLabel}
              </td>
              <td
                style={{
                  border: '1.5px solid #222222',
                  padding: '14px 16px',
                  fontSize: '23px',
                  fontWeight: 700,
                  verticalAlign: 'middle',
                }}
              >
                {formatCurrency(data.unitPrice)} đồng
              </td>
            </tr>

            <tr>
              <td
                style={{
                  border: '1.5px solid #222222',
                  padding: '14px 12px',
                  fontSize: '23px',
                  fontWeight: 700,
                  textAlign: 'center',
                  verticalAlign: 'middle',
                }}
              >
                {data.datesLabel}
              </td>
              <td
                style={{
                  border: '1.5px solid #222222',
                  padding: '14px 16px',
                  fontSize: '22px',
                  fontWeight: 700,
                  verticalAlign: 'middle',
                  wordBreak: 'break-word',
                }}
              >
                {data.datesText}
              </td>
            </tr>

            <tr>
              <td
                style={{
                  border: '1.5px solid #222222',
                  padding: '12px 12px',
                  fontSize: '23px',
                  fontWeight: 700,
                  textAlign: 'center',
                  verticalAlign: 'middle',
                }}
              >
                <div>{data.countLabel}</div>
                {data.countSubLabel && (
                  <div style={{ fontSize: '19px', fontWeight: 400, marginTop: '2px' }}>
                    {data.countSubLabel}
                  </div>
                )}
              </td>
              <td
                style={{
                  border: '1.5px solid #222222',
                  padding: '14px 16px',
                  fontSize: '23px',
                  fontWeight: 700,
                  verticalAlign: 'middle',
                }}
              >
                {data.countDisplay}
              </td>
            </tr>

            <tr>
              <td
                style={{
                  border: '1.5px solid #222222',
                  padding: '14px 12px',
                  fontSize: '23px',
                  fontWeight: 700,
                  textAlign: 'center',
                  verticalAlign: 'middle',
                }}
              >
                Tổng tiền học
              </td>
              <td
                style={{
                  border: '1.5px solid #222222',
                  padding: '14px 16px',
                  fontSize: '23px',
                  fontWeight: 700,
                  verticalAlign: 'middle',
                }}
              >
                {formatCurrency(data.totalAmount)} đồng
              </td>
            </tr>
          </tbody>
        </table>

        <div
          style={{
            marginTop: '14px',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '16px',
          }}
        >
          <div style={{ flex: 1, fontSize: '22px', lineHeight: 1.48 }}>
            <div style={{ marginBottom: '8px', paddingLeft: '22px', textIndent: '-18px' }}>
              <span>• </span>
              <span style={{ fontWeight: 700, fontStyle: 'italic' }}>Nội dung ghi:</span>
              <span>&nbsp;&nbsp;</span>
              <span style={{ color: '#9e2621', fontWeight: 700 }}>{data.transferContent}</span>
            </div>

            <div style={{ marginBottom: '8px', paddingLeft: '22px', textIndent: '-18px' }}>
              <span>• </span>
              <span style={{ fontStyle: 'italic' }}>
                Kính nhờ bố/mẹ hoàn thành vào các ngày:{' '}
              </span>
              <span style={{ color: '#9e2621', fontWeight: 700, fontStyle: 'italic' }}>
                {data.dueDateText}
              </span>
            </div>

            {showBank && (
              <div style={{ marginBottom: '8px', paddingLeft: '22px', textIndent: '-18px' }}>
                <span>• </span>
                <span style={{ fontWeight: 700, fontStyle: 'italic' }}>
                  Thông tin chuyển khoản:{' '}
                </span>
                <span style={{ fontWeight: 700 }}>{data.bankInfoText}</span>
              </div>
            )}

            {data.showZaloLine && (
              <div style={{ paddingLeft: '22px', textIndent: '-18px' }}>
                <span>• </span>
                <span style={{ fontStyle: 'italic' }}>
                  Mọi trao đổi riêng về Học phí và ảnh chuyển khoản quý phụ huynh nhắn tin cho
                  zalo: {data.zaloContact}
                </span>
              </div>
            )}
          </div>

          {showQr && (
            <div
              style={{
                flexShrink: 0,
                backgroundColor: '#ffffff',
                border: '1px solid #d4d1c9',
                borderRadius: '6px',
                padding: '8px',
                textAlign: 'center',
              }}
            >
              <img
                src={data.qrImageDataUrl}
                alt="QR chuyển khoản"
                style={{
                  width: `${qrPx}px`,
                  height: `${qrPx}px`,
                  objectFit: 'contain',
                  display: 'block',
                  margin: '0 auto',
                }}
              />
              {data.qrCaption && (
                <div
                  style={{
                    fontSize: '15px',
                    fontWeight: 700,
                    marginTop: '6px',
                    color: '#222222',
                    maxWidth: `${qrPx}px`,
                    lineHeight: 1.25,
                  }}
                >
                  {data.qrCaption}
                </div>
              )}
            </div>
          )}
        </div>

        <div
          style={{
            textAlign: 'right',
            fontSize: '23px',
            fontWeight: 700,
            marginTop: '12px',
            paddingRight: '8px',
          }}
        >
          {data.closingText}
        </div>
      </div>
    )
  },
)
