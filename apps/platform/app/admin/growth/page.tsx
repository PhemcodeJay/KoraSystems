

  
  ;






  
    
      <div>
        
        <p className="mt-0.5 text-sm text-ink-500">
          
        </p>
      </div>

      
      
        
          
            d.revenueGrowth === null
              ? "No prior period"
              : `${d.revenueGrowth >= 0 ? "+" : ""}${fmtPct(
                  Math.abs(d.revenueGrowth)
                )} vs previous 30d`
          }
        />

        
      </div>

      
          
        </div>

        <div className="p-5">
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={series}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis dataKey="label" />
              <YAxis />
              <Tooltip />

              <Line
                
                
                
                strokeWidth={2}
                dot={{ fill: "#059669" }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      

        {/* User growth */}
        <Card>
          <div className="border-b border-ink-200 px-5 py-4">
            
            <p className="mt-0.5 text-xs text-ink-500">
              Active accounts by role on the platform
            </p>
          </div>

          <div className="p-5">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={roleData}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />

                <Bar
                  dataKey="value"
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Outstanding credit */}
        <Card>
          <div className="border-b border-ink-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-ink-900">
              Outstanding credit
            </h2>
            <p className="mt-0.5 text-xs text-ink-500">
              Loan principal not yet repaid
            </p>
          </div>

          <div className="p-5">
            <Stat
              label="Outstanding"
              value={fmtKES(d.outstanding)}
              tone="warning"
            />

            <Stat
              label="Repayment rate"
              value={fmtPct(d.repaymentRate)}
              hint={
                d.repaymentRate >= 0.8
                  ? "Healthy"
                  : "Needs attention"
              }
            />
          </div>
        </Card>

        {/* Credit desk */}
        <Card>
          <div className="border-b border-ink-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-ink-900">
              Credit desk
            </h2>
            <p className="mt-0.5 text-xs text-ink-500">
              
            </p>
          </div>

          <div className="p-5">
            <Stat
              label="Pending review"
              
              tone="warning"
            />

            <Stat
              label="Total loans"
              
            />
          </div>
        </Card>

      </div>
    </div>
  );
}
